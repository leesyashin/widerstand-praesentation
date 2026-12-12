// Anmerkungen lesen und abhaken – für Claude.
// Aufruf: npm run notes                                  → Übersicht aller Decks mit Anzahl offener Anmerkungen
//         npm run notes -- <deck>                        → offene Anmerkungen mit Kontext (Folie, Element, Pin-Lage)
//         npm run notes -- <deck> --all                  → auch erledigte
//         npm run notes -- <deck> --json                 → Rohdaten (annotations.json) als JSON
//         npm run notes -- <deck> --done <id> "<Antwort>" → abhaken: status done + reply + doneAt
import { readAnnotations, updateAnnotation } from '../server/annotations'
import { isDeckName, listDeckNames, readDeck } from '../server/decks'
import type { Annotation } from '../src/schema/annotations'
import type { Deck, Element, Slide } from '../src/schema/deck'
import { elementSnippet, findElement, formatDate, hitElement, masterOf, TYPE_LABEL } from '../src/view/locate'

const args = process.argv.slice(2)
const flag = (f: string) => args.includes(f)
const doneAt = args.indexOf('--done')
const doneId = doneAt >= 0 ? args[doneAt + 1] : undefined
const doneReply = doneAt >= 0 ? args[doneAt + 2] : undefined
// Positionsargumente ohne Flags und ohne die Werte von --done.
const positional = args.filter((a, i) => !a.startsWith('-') && !(doneAt >= 0 && i > doneAt))
const deckName = positional[0]

const fail = (message: string): never => {
  console.error(`✗ ${message}`)
  process.exit(1)
}

const frame = (el: Element) => {
  const { x, y, w, h, rotation } = el.frame
  return `x ${Math.round(x)}, y ${Math.round(y)}, ${Math.round(w)}×${Math.round(h)}${rotation ? `, gedreht ${rotation}°` : ''}`
}

const quote = (text: string) =>
  text
    .split('\n')
    .map((l) => `      ${l}`)
    .join('\n')
    .trimStart()

function describeElement(deck: Deck, slide: Slide, id: string): string[] {
  const el = findElement(deck, slide, id)
  if (!el) return [`Element: ${id}  (gibt es auf dieser Folie nicht mehr)`]
  const master = masterOf(deck, slide, id)
  const snippet = elementSnippet(el, 80)
  return [
    `Element: ${id}${master ? `  (Master „${master}“)` : ''}  ·  Typ ${el.type} (${TYPE_LABEL[el.type]})${el.name ? `  ·  Name „${el.name}“` : ''}`,
    ...(snippet ? [`Inhalt:  ${el.type === 'text' ? `„${snippet}“` : snippet}`] : []),
    `Rahmen:  ${frame(el)}`,
  ]
}

function describe(deck: Deck, a: Annotation, number: number): string {
  const lines: string[] = []
  const index = a.slide ? deck.slides.findIndex((s) => s.id === a.slide) : -1
  const slide = index >= 0 ? deck.slides[index] : undefined
  const head = `#${number}  ${a.id}  ·  ${a.status === 'open' ? 'OFFEN' : 'ERLEDIGT'}  ·  ${formatDate(a.createdAt)}`
  lines.push(head)
  if (a.target.type === 'deck') {
    lines.push('Ziel:    ganzes Deck')
  } else {
    lines.push(slide ? `Folie:   ${a.slide}  ·  Nr. ${index + 1} von ${deck.slides.length}  ·  ${firstText(slide)}` : `Folie:   ${a.slide}  (gibt es nicht mehr)`)
    if (a.target.type === 'slide') lines.push('Ziel:    ganze Folie')
    else if (a.target.type === 'element') lines.push(...(slide ? describeElement(deck, slide, a.target.element) : [`Element: ${a.target.element}`]).map((l, i) => (i === 0 ? `Ziel:    ${l}` : `         ${l}`)))
    else {
      lines.push(`Ziel:    Pin bei x ${Math.round(a.target.x)}, y ${Math.round(a.target.y)}  (Folie ${deck.format.width}×${deck.format.height})`)
      const under = slide ? hitElement(deck, slide, a.target.x, a.target.y) : undefined
      if (under) lines.push(...describeElement(deck, slide!, under.id).map((l) => `         darunter ${l}`))
      else if (slide) lines.push('         darunter kein Element (leere Fläche)')
    }
  }
  lines.push(`Text:    ${quote(a.text)}`)
  if (a.reply) lines.push(`Antwort: ${quote(a.reply)}${a.doneAt ? `  (${formatDate(a.doneAt)})` : ''}`)
  return lines.join('\n')
}

/** Titel/erster Text einer Folie, damit man sie ohne Nachschlagen erkennt. */
function firstText(slide: Slide): string {
  const t = slide.elements.find((e) => e.type === 'text' && !e.hidden)
  return t ? `„${elementSnippet(t, 60)}“` : '(ohne Text)'
}

async function overview() {
  const names = await listDeckNames()
  if (!names.length) return console.log('Keine Decks in decks/.')
  let total = 0
  for (const name of names) {
    const r = await readAnnotations(name)
    if (!r.ok) {
      console.log(`${name.padEnd(24)} ✗ annotations.json ungültig: ${r.issues[0]?.message ?? ''}`)
      continue
    }
    const open = r.annotations.items.filter((a) => a.status === 'open').length
    total += open
    console.log(`${name.padEnd(24)} ${open === 0 ? '–' : `${open} offen`}${r.annotations.items.length > open ? `  (${r.annotations.items.length - open} erledigt)` : ''}`)
  }
  console.log(`\n${total} offene Anmerkung${total === 1 ? '' : 'en'} insgesamt.  Details: npm run notes -- <deck>`)
}

async function main() {
  if (!deckName) return overview()
  if (!isDeckName(deckName)) return fail(`Ungültiger Deck-Name: ${deckName}`)
  const deckResult = await readDeck(deckName)
  if (!deckResult.ok) return fail(`decks/${deckName}/deck.json ist ungültig – erst "npm run validate -- ${deckName}"`)
  const deck = deckResult.deck

  if (doneAt >= 0) {
    if (!doneId || !doneReply?.trim()) return fail('Aufruf: npm run notes -- <deck> --done <id> "<Antwort: was wurde geändert?>"')
    const r = await updateAnnotation(deckName, doneId, (a) => ({
      ...a,
      status: 'done',
      reply: doneReply.trim(),
      doneAt: new Date().toISOString(),
    }))
    if (!r.ok) return fail(r.issues.map((i) => `${i.path} ${i.message}`).join('; '))
    if (!r.found) return fail(`Anmerkung „${doneId}“ gibt es in ${deckName} nicht. IDs: npm run notes -- ${deckName} --all`)
    const open = r.annotations.items.filter((a) => a.status === 'open').length
    console.log(`✓ ${doneId} abgehakt.  ${open === 0 ? 'Keine offenen Anmerkungen mehr.' : `Noch ${open} offen.`}`)
    return
  }

  const r = await readAnnotations(deckName)
  if (!r.ok) return fail(`decks/${deckName}/annotations.json ist ungültig: ${r.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`)
  const all = r.annotations.items
  const items = flag('--all') ? all : all.filter((a) => a.status === 'open')

  if (flag('--json')) {
    console.log(JSON.stringify({ version: 1, items }, null, 2))
    return
  }

  const open = all.filter((a) => a.status === 'open').length
  console.log(`${deck.title}  (${deckName})  ·  ${deck.slides.length} Folien  ·  ${open} offen${flag('--all') ? `, ${all.length - open} erledigt` : ''}\n`)
  if (!items.length) {
    console.log(all.length ? 'Keine offenen Anmerkungen. (--all zeigt auch die erledigten)' : 'Noch keine Anmerkungen.')
    return
  }
  // Reihenfolge: Deck-Notizen, dann nach Folie, dann nach Zeit. Die Nummer ist die Position in der Datei (wie in der App).
  const rank = (a: Annotation) => (a.target.type === 'deck' ? -1 : deck.slides.findIndex((s) => s.id === a.slide))
  const sorted = [...items].sort((x, y) => rank(x) - rank(y) || x.createdAt.localeCompare(y.createdAt))
  console.log(sorted.map((a) => describe(deck, a, all.indexOf(a) + 1)).join('\n\n'))
  if (open > 0) console.log(`\nAbhaken: npm run notes -- ${deckName} --done <id> "<was wurde geändert>"`)
}

await main()
