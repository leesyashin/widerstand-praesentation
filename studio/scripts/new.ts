// Legt ein neues Deck an (decks/<name>/deck.json) – leer oder aus einer Vorlage.
// Aufruf: npm run new -- <name> [--template <vorlage>] [--title "…"] [--category schule|kunde|portfolio|archiv|demo] [--theme <theme>]
//   <name>      kebab-case, z. B. referat-geschichte
//   --template  Vorlage aus templates/decks/ (portfolio, angebot, pitch, vortrag …); ohne: eine leere Titelfolie
//   --title     Titel des Decks (Standard: aus dem Namen)
//   --category  meta.category für die Sammlung
//   --theme     Theme der leeren Vorlage (Standard silber); bei --template gilt das Theme der Vorlage
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fail, parseArgs } from '../server/cli'
import { DECKS_DIR, isDeckName, listThemeNames } from '../server/decks'
import { readDeckTemplates } from '../server/templates'
import { DeckMeta, type Deck } from '../src/schema/deck'

const args = parseArgs(process.argv.slice(2), ['--template', '--title', '--category', '--theme'])
const name = args.positional[0]
if (!name) fail('Aufruf: npm run new -- <name> [--template <vorlage>] [--title "…"] [--category schule|kunde|portfolio|archiv|demo] [--theme <theme>]')
if (!isDeckName(name)) fail(`Ungültiger Name „${name}“: nur Kleinbuchstaben, Ziffern und Bindestriche (kebab-case), z. B. referat-geschichte`)
const dir = path.join(DECKS_DIR, name)
if (existsSync(dir)) fail(`decks/${name} gibt es schon – anderen Namen wählen oder den Ordner bewusst löschen`)

const category = args.get('--category')
if (category && !DeckMeta.shape.category.safeParse(category).success) {
  fail(`Unbekannte Kategorie „${category}“. Erlaubt: schule, kunde, portfolio, archiv, demo`)
}
const title =
  args.get('--title') ?? name.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
const today = new Date().toISOString().slice(0, 10)

let deck: Deck
const templateName = args.get('--template')
if (templateName) {
  const entries = await readDeckTemplates()
  const found = entries.find((e) => e.template?.name === templateName)?.template
  if (!found) {
    fail(`Vorlage „${templateName}“ gibt es nicht. Vorhanden: ${entries.flatMap((e) => (e.template ? [e.template.name] : [])).join(', ') || '(keine)'}`)
  }
  deck = structuredClone(found.deck)
  deck.title = title
  deck.description = undefined
} else {
  const theme = args.get('--theme') ?? 'silber'
  const themes = await listThemeNames()
  if (!themes.includes(theme)) fail(`Theme „${theme}“ gibt es nicht. Vorhanden: ${themes.join(', ')}`)
  deck = {
    version: 1,
    title,
    format: { preset: '16:9', width: 1920, height: 1080 },
    theme,
    slides: [
      {
        id: 'titel',
        elements: [
          {
            id: 'titel-text',
            type: 'text',
            content: title,
            style: 'display',
            verticalAlign: 'middle',
            frame: { x: 160, y: 340, w: 1600, h: 400 },
            build: { in: { preset: 'blurRise' }, trigger: 'afterPrevious' },
          },
        ],
      },
    ],
  }
}
deck.meta = { ...deck.meta, ...(category ? { category: category as NonNullable<DeckMeta['category']> } : {}), date: today }

// $schema zuerst – wie in allen Decks.
const out = { $schema: '../../src/schema/deck.schema.json', ...deck }
await mkdir(dir, { recursive: true })
await writeFile(path.join(dir, 'deck.json'), JSON.stringify(out, null, 2) + '\n')

console.log(`✓ decks/${name}/deck.json angelegt  ·  „${title}“  ·  ${deck.slides.length} Folie${deck.slides.length === 1 ? '' : 'n'}${templateName ? `  ·  Vorlage ${templateName}` : ''}${category ? `  ·  ${category}` : ''}`)
console.log(`Weiter: npm run inspect -- ${name}   ·   npm run shots -- ${name} --sheet   ·   npm run audit -- ${name}`)
