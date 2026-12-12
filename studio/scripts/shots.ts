// Rendert Folien als PNG, damit Claude (und du) das Ergebnis sehen können.
// Aufruf: npm run shots                              → alle Decks, Endzustand jeder Folie
//         npm run shots -- <deck>                    → nur ein Deck
//         npm run shots -- <deck> --steps            → zusätzlich den Stand nach jedem Klick
//         npm run shots -- <deck> --slide <id>       → nur diese Folie (andere Dateien bleiben liegen)
//         npm run shots -- <deck> --sheet            → Kontaktbogen: alle Folien nummeriert in einem Bild (je 12 pro Bild)
//         npm run shots -- <deck> --slide <id> --frames <n> [--step <k>]
//                                                   → Filmstreifen: n Bilder über die Dauer eines Schritts (k = Klick, 0 = beim Betreten)
//         npm run shots -- <deck> --notes            → Folien mit offenen Anmerkungen, Markierungen (Nummer wie in npm run notes) eingezeichnet
// Ausgabe: shots/<deck>/<nr>-<folie>.png (Endzustand), <nr>-<folie>-klick-<n>.png (nach n Klicks),
//          _sheet.png / _sheet-<n>.png, <nr>-<folie>-frames-<k>.png, <nr>-<folie>-notizen.png
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Page } from 'playwright'
import { readAnnotations } from '../server/annotations'
import { fail, parseArgs, renderUrl, startStudio } from '../server/cli'
import { listDeckNames, readDeck, STUDIO_ROOT } from '../server/decks'
import { composeSheet, type Tile } from '../server/sheets'
import { resolveSlide } from '../src/engine/masters'
import type { Annotation } from '../src/schema/annotations'
import type { Deck, Slide } from '../src/schema/deck'
import { findElement, placeLabel } from '../src/view/locate'

const args = parseArgs(process.argv.slice(2), ['--slide', '--frames', '--step'])
const withSteps = args.has('--steps')
const sheet = args.has('--sheet')
const notesMode = args.has('--notes')
const onlySlide = args.get('--slide')
const framesArg = args.get('--frames')
const frames = framesArg === undefined ? 0 : Number(framesArg)
const stepArg = args.get('--step')
const names = args.positional

if (framesArg !== undefined) {
  if (!Number.isInteger(frames) || frames < 2 || frames > 24) fail('--frames <n>: ganze Zahl von 2 bis 24')
  if (!onlySlide) fail('--frames braucht --slide <id> (Filmstreifen gibt es pro Folie)')
}
if (stepArg !== undefined && framesArg === undefined) fail('--step gehört zu --frames')
if (onlySlide && names.length !== 1) fail('--slide braucht genau ein Deck: npm run shots -- <deck> --slide <id>')

type Doc = { document: { body: { dataset: Record<string, string> } } }
type RenderApi = { __studioRender?: { durations: number[]; scrub: (s: number, t: number) => void } }

const studio = await startStudio()
let failed = false

// Läuft im Browser (als String, damit tsx keine Hilfsfunktionen einfügt).
const DRAW_MARKERS = `((list) => {
  const layer = document.createElement('div')
  layer.id = 'shots-notes'
  layer.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:none;font-family:system-ui,sans-serif'
  const badge = (x, y, label) => {
    const b = document.createElement('div')
    b.textContent = label
    b.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;min-width:56px;height:56px;padding:0 14px;box-sizing:border-box;border-radius:28px;background:#ff2d55;color:#fff;font:700 30px/56px system-ui;text-align:center;box-shadow:0 0 0 4px #fff,0 4px 16px rgba(0,0,0,.5)'
    layer.appendChild(b)
  }
  let slideBadges = 0
  for (const m of list) {
    if (m.kind === 'element') {
      const box = document.createElement('div')
      box.style.cssText = 'position:absolute;left:' + m.x + 'px;top:' + m.y + 'px;width:' + m.w + 'px;height:' + m.h + 'px;border:6px solid #ff2d55;box-sizing:border-box;border-radius:6px;background:rgba(255,45,85,.10);transform:rotate(' + (m.rotation || 0) + 'deg);box-shadow:0 0 0 3px #fff inset'
      layer.appendChild(box)
      badge(m.x - 8, Math.max(4, m.y - 28), String(m.number))
    } else if (m.kind === 'pin') {
      const dot = document.createElement('div')
      dot.style.cssText = 'position:absolute;left:' + (m.x - 14) + 'px;top:' + (m.y - 14) + 'px;width:28px;height:28px;border-radius:50%;border:5px solid #ff2d55;background:rgba(255,255,255,.8);box-sizing:border-box'
      layer.appendChild(dot)
      badge(m.x + 14, Math.max(4, m.y - 70), String(m.number))
    } else {
      badge(24 + slideBadges * 150, 24, m.number + ' Folie')
      slideBadges += 1
    }
  }
  document.body.appendChild(layer)
})`

/** Markierungen für Anmerkungen (Nummer = Position in annotations.json + 1, wie in `npm run notes`). */
async function drawMarkers(page: Page, deck: Deck, slide: Slide, marks: { number: number; note: Annotation }[]) {
  const items = marks.flatMap(({ number, note }) => {
    const t = note.target
    if (t.type === 'deck') return []
    if (t.type === 'slide') return [{ kind: 'slide', number }]
    if (t.type === 'pin') return [{ kind: 'pin', number, x: t.x, y: t.y }]
    const el = findElement(deck, slide, t.element)
    return el ? [{ kind: 'element', number, ...el.frame }] : []
  })
  await page.evaluate(`(${DRAW_MARKERS})(${JSON.stringify(items)})`)
}

try {
  const deckNames = names.length ? names : await listDeckNames()
  for (const name of deckNames) {
    const result = await readDeck(name)
    if (!result.ok) {
      failed = true
      console.error(`✗ decks/${name} ist ungültig – erst "npm run validate -- ${name}"`)
      continue
    }
    const deck = result.deck
    if (onlySlide && !deck.slides.some((s) => s.id === onlySlide)) fail(`Folie „${onlySlide}“ gibt es in ${name} nicht. IDs: ${deck.slides.map((s) => s.id).join(', ')}`)
    const page = await studio.browser.newPage({ viewport: { width: deck.format.width, height: deck.format.height } })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const outDir = path.join(STUDIO_ROOT, 'shots', name)
    await mkdir(outDir, { recursive: true })
    const aspect = deck.format.width / deck.format.height

    const annotations = await readAnnotations(name)
    const allNotes = annotations.ok ? annotations.annotations.items : []
    const openNotes = (slide: Slide) =>
      allNotes.flatMap((note, i) => (note.status === 'open' && note.slide === slide.id && note.target.type !== 'deck' ? [{ number: i + 1, note }] : []))

    const open = async (slideId: string, step?: number) => {
      await page.goto(renderUrl(studio.base, name, slideId, step))
      await page.waitForSelector('body[data-ready="1"]', { timeout: 20000 })
      return Number(await page.evaluate(() => (globalThis as unknown as Doc).document.body.dataset.steps ?? '1'))
    }
    const shoot = async (slideId: string, file: string | null, step?: number, markers = false) => {
      const steps = await open(slideId, step)
      if (markers) await drawMarkers(page, deck, deck.slides.find((s) => s.id === slideId)!, openNotes(resolveSlide(deck, deck.slides.find((s) => s.id === slideId)!)))
      const buffer = await page.screenshot(file ? { path: path.join(outDir, file) } : { type: 'jpeg', quality: 86 })
      return { steps, buffer }
    }

    const slides = deck.slides.map((s, i) => ({ slide: s, nr: String(i + 1).padStart(2, '0'), index: i }))
    const selected = onlySlide ? slides.filter((s) => s.slide.id === onlySlide) : slides

    if (sheet) {
      // Kontaktbogen: je 12 Folien (3 Spalten), damit Text lesbar bleibt.
      const tiles: Tile[] = []
      for (const { slide, index } of selected) {
        const { buffer } = await shoot(slide.id, null, undefined, notesMode)
        const open = openNotes(slide).length
        tiles.push({ image: buffer, mime: 'image/jpeg', badge: String(index + 1), caption: `${slide.id}${open ? `  ·  ${open} offen` : ''}` })
      }
      const per = 12
      const files: string[] = []
      for (let i = 0; i < tiles.length; i += per) {
        const part = tiles.slice(i, i + per)
        const png = await composeSheet(studio.browser, part, { cols: 3, width: 1600, aspect, title: `${deck.title} – Folien ${i + 1}–${i + part.length} von ${tiles.length}` })
        const file = tiles.length > per ? `_sheet-${i / per + 1}.png` : '_sheet.png'
        await writeFile(path.join(outDir, file), png)
        files.push(file)
      }
      console.log(`✓ shots/${name}/${files.join(', ')}  ·  ${tiles.length} Folien`)
    } else if (framesArg !== undefined) {
      const { slide, nr } = selected[0]!
      const total = await open(slide.id)
      const info = await page.evaluate(() => (globalThis as unknown as RenderApi).__studioRender?.durations ?? [])
      if (!info.length) throw new Error('Render-Ansicht liefert keine Zeitdaten')
      // Standard-Schritt: der erste mit Dauer (beim Betreten, sonst der erste Klick).
      const step = stepArg === undefined ? Math.max(0, info.findIndex((d) => d > 0)) : Number(stepArg)
      if (!Number.isInteger(step) || step < 0 || step >= total) fail(`--step ${stepArg}: Folie „${slide.id}“ hat die Schritte 0–${total - 1} (0 = beim Betreten, 1… = Klicks)`)
      const duration = info[step] ?? 0
      if (duration <= 0) fail(`Schritt ${step} von „${slide.id}“ hat keine Animation (Dauer 0). Schritte mit Dauer: ${info.flatMap((d, i) => (d > 0 ? [`${i} (${d.toFixed(2)} s)`] : [])).join(', ') || 'keine'}`)
      const tiles: Tile[] = []
      for (let i = 0; i < frames; i++) {
        const t = (duration * i) / (frames - 1)
        await page.evaluate(([s, sec]) => (globalThis as unknown as RenderApi).__studioRender!.scrub(s!, sec!), [step, t] as const)
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
        tiles.push({ image: await page.screenshot({ type: 'jpeg', quality: 88 }), mime: 'image/jpeg', badge: String(i + 1), caption: `${Math.round(t * 1000)} ms` })
      }
      const cols = frames <= 3 ? frames : frames <= 6 ? 3 : 4
      const png = await composeSheet(studio.browser, tiles, { cols, width: 1800, aspect, title: `${deck.title} – ${slide.id}, ${step === 0 ? 'beim Betreten' : `Klick ${step}`}: ${duration.toFixed(2)} s in ${frames} Bildern` })
      const file = `${nr}-${slide.id}-frames-${step}.png`
      await writeFile(path.join(outDir, file), png)
      console.log(`✓ shots/${name}/${file}  ·  Schritt ${step} (${duration.toFixed(2)} s), ${frames} Bilder`)
    } else if (notesMode) {
      let count = 0
      for (const { slide, nr } of selected) {
        const marks = openNotes(slide)
        if (!marks.length) continue
        await shoot(slide.id, `${nr}-${slide.id}-notizen.png`, undefined, true)
        count += 1
        console.log(`  ${nr}-${slide.id}-notizen.png`)
        for (const { number, note } of marks) console.log(`    ${number}  ${placeLabel(deck, note)}: ${note.text.replace(/\s+/g, ' ').slice(0, 100)}`)
      }
      const deckNotes = allNotes.filter((a) => a.status === 'open' && a.target.type === 'deck')
      for (const a of deckNotes) console.log(`  (Deck) ${allNotes.indexOf(a) + 1}  ${a.text.replace(/\s+/g, ' ').slice(0, 100)}`)
      console.log(`✓ shots/${name}/  ·  ${count} Folie${count === 1 ? '' : 'n'} mit offenen Anmerkungen`)
    } else {
      if (!onlySlide) {
        // Ganzes Deck: Ordner neu füllen. Mit --slide bleiben die anderen Dateien liegen.
        await rm(outDir, { recursive: true, force: true })
        await mkdir(outDir, { recursive: true })
      } else {
        for (const f of await readdir(outDir)) if (f.startsWith(`${selected[0]!.nr}-${onlySlide}`) && f.endsWith('.png')) await rm(path.join(outDir, f))
      }
      for (const { slide, nr } of selected) {
        const { steps } = await shoot(slide.id, `${nr}-${slide.id}.png`)
        if (withSteps && steps > 1) {
          // Schritt 0 läuft automatisch beim Betreten; danach je ein Klick.
          for (let s = 0; s < steps - 1; s++) await shoot(slide.id, `${nr}-${slide.id}-klick-${s}.png`, s)
        }
      }
      console.log(`✓ shots/${name}/  ·  ${selected.length} Folie${selected.length === 1 ? '' : 'n'}`)
    }
    await page.close()
  }
} finally {
  await studio.close()
}
process.exit(failed ? 1 : 0)
