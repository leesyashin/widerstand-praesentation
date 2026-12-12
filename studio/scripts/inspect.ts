// Text-Gliederung eines Decks – schneller Überblick ohne die ganze JSON zu lesen.
// Aufruf: npm run inspect -- <deck>              → alle Folien: Nummer, ID, Layout/Master, Übergang, Hintergrund,
//                                                  Elemente (ID, Typ, Rahmen, Textanfang/Quelle, Build/Bewegung),
//                                                  Klick-Schritte, Notizanfang, offene Anmerkungen
//         npm run inspect -- <deck> --slide <id> → eine Folie ausführlich (ganzer Text, Master-Elemente, alle Builds)
import { readAnnotations } from '../server/annotations'
import { fail, parseArgs } from '../server/cli'
import { isDeckName, readDeck } from '../server/decks'
import { computeSteps, type Step } from '../src/engine/timeline'
import { resolveSlide } from '../src/engine/masters'
import type { Background, Deck, Element, Slide } from '../src/schema/deck'
import { elementSnippet } from '../src/view/locate'

const args = parseArgs(process.argv.slice(2), ['--slide'])
const name = args.positional[0]
if (!name) fail('Aufruf: npm run inspect -- <deck> [--slide <id>]')
if (!isDeckName(name)) fail(`Ungültiger Deck-Name: ${name}`)
const result = await readDeck(name)
if (!result.ok) fail(`decks/${name}/deck.json ist ungültig – erst "npm run validate -- ${name}"\n${result.issues.map((i) => `  ${i.path || '(Datei)'}: ${i.message}`).join('\n')}`)
const deck: Deck = result.deck
const only = args.get('--slide')
if (only && !deck.slides.some((s) => s.id === only)) fail(`Folie „${only}“ gibt es nicht. IDs: ${deck.slides.map((s) => s.id).join(', ')}`)

const notes = await readAnnotations(name)
const openBySlide = new Map<string, number>()
let openTotal = 0
let openDeck = 0
if (notes.ok) {
  for (const a of notes.annotations.items) {
    if (a.status !== 'open') continue
    openTotal += 1
    if (a.slide) openBySlide.set(a.slide, (openBySlide.get(a.slide) ?? 0) + 1)
    else openDeck += 1
  }
}

const n = (v: number) => String(Math.round(v * 100) / 100)
const sec = (s: number) => `${n(s)} s`

function background(bg: Background | undefined): string {
  if (!bg) return 'Standard (Theme)'
  switch (bg.type) {
    case 'color':
      return `Farbe ${bg.color}`
    case 'gradient':
      return `Verlauf ${bg.from} → ${bg.to}`
    case 'meshGradient':
      return `Licht-Verlauf${bg.colors ? ` (${bg.colors.length} Farben)` : ''}${bg.animate ? ', animiert' : ''}`
    case 'image':
      return `Bild ${bg.src}`
    case 'video':
      return `Video ${bg.src}`
    case 'generative':
      return `Muster ${bg.pattern}`
  }
}

/** Kurzform einer Einblendung/Ausblendung, z. B. „blurRise 0.6 s“. */
function animText(a: { preset: string; duration?: number; direction?: string }): string {
  return `${a.preset}${a.direction ? ` ${a.direction}` : ''}${a.duration ? ` ${sec(a.duration / 1000)}` : ''}`
}

/** Pro Element: was in welchem Schritt passiert. Schritt 0 = automatisch beim Betreten, k1… = Klick. */
function timelineOf(steps: Step[]): Map<string, string[]> {
  const map = new Map<string, string[]>()
  const add = (id: string, text: string) => map.set(id, [...(map.get(id) ?? []), text])
  steps.forEach((step, i) => {
    const label = i === 0 ? 'auto' : `K${i}`
    for (const it of step.items) add(it.element.id, `${label}: ${it.kind === 'in' ? 'ein' : 'aus'} ${animText(it.anim)}`)
    for (const m of step.motions) {
      const props = m.motion.keys ? 'keys' : m.motion.path ? 'pfad' : m.motion.physics ? 'physik' : Object.keys({ ...m.motion.from, ...m.motion.to }).join('/')
      add(m.element.id, `${label}: Bewegung ${props}${m.loop ? ' ∞' : ''}`)
    }
  })
  return map
}

function detail(el: Element, full: boolean): string {
  switch (el.type) {
    case 'text': {
      const style = el.style ? `${el.style}${el.fontSize ? ` ${el.fontSize}px` : ''}` : el.fontSize ? `${el.fontSize}px` : ''
      return `${style ? `[${style}] ` : ''}„${elementSnippet(el, full ? 400 : 48)}“`
    }
    case 'image':
    case 'video':
    case 'lottie':
      return el.src
    case 'html':
      return `${el.src}${el.interactive ? ' (bedienbar)' : ''}`
    case 'icon':
      return el.icon
    case 'custom':
      return `${el.component}${full && el.props ? ' ' + JSON.stringify(el.props).slice(0, 300) : ''}`
    case 'chart':
      return `${el.chart}, ${el.data.length} Werte (${el.data.map((d) => d.label).join(', ').slice(0, full ? 200 : 40)})`
    case 'shape':
      return `${el.shape}${el.fill ? ` ${el.fill}` : ''}${el.glass ? ' Glas' : ''}`
    case 'particles':
      return el.preset
    case 'generative':
      return el.pattern
    case 'path':
      return el.text ? `Text auf Pfad „${elementSnippet(el, 40)}“` : 'Vektorpfad'
  }
}

function frameText(el: Element): string {
  const { x, y, w, h, rotation } = el.frame
  return `${n(x)},${n(y)} ${n(w)}×${n(h)}${rotation ? ` ∠${rotation}°` : ''}`
}

function describe(slide: Slide, index: number, full: boolean): string[] {
  const resolved = resolveSlide(deck, slide)
  const steps = computeSteps(resolved)
  const clicks = steps.length - 1
  const lines: string[] = []
  const open = openBySlide.get(slide.id) ?? 0
  const head = [
    `Folie ${index + 1}/${deck.slides.length}  ${slide.id}`,
    slide.layout ? `Layout ${slide.layout}` : '',
    slide.master ? `Master ${slide.master}` : '',
    slide.skip ? 'ÜBERSPRUNGEN' : '',
    open ? `${open} offene Anmerkung${open === 1 ? '' : 'en'}` : '',
  ].filter(Boolean)
  lines.push(head.join('  ·  '))
  const transition = slide.transition ? `${slide.transition.type}${slide.transition.duration ? ` ${sec(slide.transition.duration / 1000)}` : ''}${slide.transition.direction ? ` ${slide.transition.direction}` : ''}` : '–'
  const fx = (slide.effects ?? resolved.effects ?? []).map((e) => e.type).join(', ')
  lines.push(`  Übergang: ${transition}  ·  Hintergrund: ${background(resolved.background)}${fx ? `  ·  Effekte: ${fx}` : ''}`)
  const auto = steps[0]!
  const autoText = auto.items.length || auto.motions.length ? `Auto ${sec(auto.duration)}` : 'kein Auto-Schritt'
  lines.push(`  Klick-Schritte: ${clicks}  (${autoText}${slide.scene ? `, Szene${slide.scene.loop ? ' mit Schleife' : ''}${slide.scene.duration ? ` ${sec(slide.scene.duration / 1000)}` : ''}` : ''}${slide.world ? ', Kamera-Position' : ''})`)
  if (slide.master) {
    const m = deck.masters?.find((x) => x.id === slide.master)
    if (m) lines.push(`  Master-Elemente: ${m.elements.map((e) => e.id).join(', ') || '–'}`)
  }
  const timeline = timelineOf(steps)
  const idWidth = Math.min(28, Math.max(4, ...slide.elements.map((e) => e.id.length)))
  const typeWidth = Math.max(4, ...slide.elements.map((e) => e.type.length))
  for (const el of slide.elements) {
    const flags = [el.hidden ? 'versteckt' : '', el.locked ? 'gesperrt' : '', el.depth ? `Tiefe ${el.depth}` : '', el.match ? `match ${el.match}` : '', el.auditIgnore?.length ? `audit-aus ${el.auditIgnore.join('/')}` : ''].filter(Boolean)
    const tl = timeline.get(el.id)
    lines.push(
      `  - ${el.id.padEnd(idWidth)} ${el.type.padEnd(typeWidth)}  ${frameText(el).padEnd(22)} ${detail(el, full)}${tl ? `  ⟨${tl.join('; ')}⟩` : ''}${flags.length ? `  {${flags.join(', ')}}` : ''}`,
    )
  }
  if (!slide.elements.length) lines.push('  (keine Elemente)')
  if (slide.notes) {
    const flat = slide.notes.replace(/\s*\n\s*/g, ' ')
    lines.push(`  Notiz: ${full || flat.length <= 80 ? flat : flat.slice(0, 79) + '…'}`)
  }
  return lines
}

const meta = deck.meta
const head = [
  `${deck.title}  (${name})`,
  `${deck.format.preset} ${deck.format.width}×${deck.format.height}`,
  deck.theme ? `Theme ${deck.theme}` : 'ohne Theme',
  `${deck.slides.length} Folien`,
  `${openTotal} offene Anmerkung${openTotal === 1 ? '' : 'en'}${openDeck ? ` (davon ${openDeck} zum ganzen Deck)` : ''}`,
]
console.log(head.join('  ·  '))
if (meta) console.log(`Sammlung: ${[meta.category, meta.date, meta.tags?.length ? meta.tags.join(', ') : ''].filter(Boolean).join('  ·  ')}`)
if (deck.masters?.length) console.log(`Master: ${deck.masters.map((m) => m.id).join(', ')}`)
console.log('')
const list = deck.slides.flatMap((s, i) => (only && s.id !== only ? [] : [describe(s, i, Boolean(only)).join('\n')]))
console.log(list.join('\n\n'))
