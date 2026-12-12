// Automatische Sichtprüfung im Browser (Endzustand jeder Folie).
// Aufruf: npm run audit                 → alle Decks und alle Deck-Vorlagen (templates/decks)
//         npm run audit -- <deck>       → nur ein Deck
//         npm run audit -- <deck> --slide <id>   → nur eine Folie
//         npm run audit -- --hints-off  → Hinweise weglassen (nur Fehler zeigen)
// Geprüft wird: Text läuft über seinen Rahmen (overflow), Element (teilweise) außerhalb der Folie (outside),
// Textelemente überlappen sich (overlap), zu kleine Schrift (small-text), zu geringer Kontrast (contrast),
// fehlende Dateien/Platzhalter (missing-file) und Anmerkungen auf entfernte Folien/Elemente (nur Hinweis).
// Fehler → Exit-Code 1, Hinweise nie. Bewusste Ausnahme: am Element `"auditIgnore": ["overflow", …]` (siehe deck.schema.json).
import { cp, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { auditSlide, type Finding } from '../server/audit'
import { readAnnotations } from '../server/annotations'
import { fail, parseArgs, startStudio } from '../server/cli'
import { DECKS_DIR, isDeckName, listDeckNames, readDeck, TEMPLATES_DIR } from '../server/decks'
import { readDeckTemplates } from '../server/templates'
import { findElement } from '../src/view/locate'
import type { Deck } from '../src/schema/deck'

const args = parseArgs(process.argv.slice(2), ['--slide'])
const hintsOff = args.has('--hints-off')
const onlySlide = args.get('--slide')
const wanted = args.positional[0]
if (wanted && !isDeckName(wanted)) fail(`Ungültiger Deck-Name: ${wanted}`)
if (onlySlide && !wanted) fail('--slide braucht ein Deck: npm run audit -- <deck> --slide <id>')

type Job = { label: string; folder: string; temp: boolean }
const jobs: Job[] = []
if (wanted) jobs.push({ label: wanted, folder: wanted, temp: false })
else {
  for (const name of await listDeckNames()) jobs.push({ label: name, folder: name, temp: false })
  // Vorlagen sind keine Decks im Ordner decks/ – für die Prüfung kurz als Deck bereitstellen.
  for (const t of await readDeckTemplates()) if (t.template) jobs.push({ label: `vorlage:${t.template.name}`, folder: `zz-audit-${t.template.name}`, temp: true })
}

const tempFolders: string[] = []
const cleanup = () => Promise.all(tempFolders.map((f) => rm(path.join(DECKS_DIR, f), { recursive: true, force: true })))
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => void cleanup().then(() => process.exit(130)))

for (const job of jobs.filter((j) => j.temp)) {
  const name = job.folder.replace('zz-audit-', '')
  await mkdir(path.join(DECKS_DIR, job.folder), { recursive: true })
  await cp(path.join(TEMPLATES_DIR, 'decks', `${name}.json`), path.join(DECKS_DIR, job.folder, 'deck.json'))
  tempFolders.push(job.folder)
}

const studio = await startStudio()
const findings = new Map<string, Finding[]>()
const counts = { slides: 0 }
let crashed = false

async function run(job: Job) {
  const out: Finding[] = []
  findings.set(job.label, out)
  const result = await readDeck(job.folder)
  if (!result.ok) {
    for (const i of result.issues) out.push({ slide: '-', index: 0, kind: 'missing-file', severity: 'error', message: `${i.path || '(Datei)'}: ${i.message}` })
    return
  }
  const deck: Deck = result.deck
  const page = await studio.browser.newPage({ viewport: { width: deck.format.width, height: deck.format.height } })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  try {
    for (const [i, slide] of deck.slides.entries()) {
      if (onlySlide && slide.id !== onlySlide) continue
      counts.slides += 1
      out.push(...(await auditSlide(page, studio.base, job.folder, deck, i)))
    }
  } finally {
    await page.close()
  }
  // Anmerkungen auf Folien/Elemente, die es nicht mehr gibt (nur Hinweis – Claude entscheidet, ob sie noch gelten).
  if (!job.temp && !onlySlide) {
    const notes = await readAnnotations(job.folder)
    if (notes.ok) {
      for (const a of notes.annotations.items) {
        if (a.status !== 'open') continue
        const slide = a.slide ? deck.slides.find((s) => s.id === a.slide) : undefined
        const index = slide ? deck.slides.indexOf(slide) + 1 : 0
        if (a.slide && !slide) out.push({ slide: a.slide, index: 0, kind: 'annotation', severity: 'hint', message: `Anmerkung ${a.id}: Folie gibt es nicht mehr` })
        else if (slide && a.target.type === 'element' && !findElement(deck, slide, a.target.element)) {
          out.push({ slide: slide.id, index, element: a.target.element, kind: 'annotation', severity: 'hint', message: `Anmerkung ${a.id}: Element gibt es nicht mehr` })
        }
      }
    }
  }
}

try {
  // Drei Decks gleichzeitig (je eine Seite) – hält die Prüfung aller Decks bei rund einer halben Minute.
  const queue = [...jobs]
  await Promise.all(
    Array.from({ length: Math.min(3, queue.length) }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        try {
          await run(job)
        } catch (err) {
          crashed = true
          console.error(`✗ ${job.label}: Prüfung abgebrochen – ${(err as Error).message}`)
        }
      }
    }),
  )
} finally {
  await studio.close()
  await cleanup()
}

let errors = 0
let hints = 0
for (const job of jobs) {
  const list = findings.get(job.label) ?? []
  const e = list.filter((f) => f.severity === 'error').length
  const h = list.length - e
  errors += e
  hints += h
  console.log(`${e ? '✗' : '✓'} ${job.label}${e || h ? `  ·  ${e} Fehler, ${h} Hinweise` : ''}`)
  for (const f of list) {
    if (hintsOff && f.severity === 'hint') continue
    const where = f.index ? `Folie ${f.index} ${f.slide}` : f.slide === '-' ? 'Deck' : `Folie ${f.slide}`
    console.log(`    ${f.severity === 'error' ? 'FEHLER ' : 'HINWEIS'}  ${where}${f.element ? ` · ${f.element}` : ''} · ${f.kind} · ${f.message}`)
  }
}
console.log(`\n${counts.slides} Folien geprüft: ${errors} Fehler, ${hints} Hinweise.${errors ? '' : ' Keine Fehler.'}`)
if (errors || hints) console.log('Bewusste Ausnahme: am Element "auditIgnore": ["overflow" | "outside" | "overlap" | "small-text" | "contrast" | "missing-file"].')
process.exit(errors || crashed ? 1 : 0)
