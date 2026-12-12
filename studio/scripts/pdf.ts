// Exportiert ein Deck als PDF: eine Seite pro Folie im Folienformat (Endzustand), Bilder in 1,5-facher Auflösung.
// Aufruf: npm run pdf -- <deck>           → exports/<deck>.pdf
//         npm run pdf -- <deck> --steps   → eine Seite pro Klick-Schritt (Aufbau Schritt für Schritt)
// Übersprungene Folien (skip) fehlen, wie in der Präsentation. Text ist im PDF Bild, nicht markierbar.
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fail, parseArgs, renderUrl, startStudio } from '../server/cli'
import { isDeckName, readDeck, STUDIO_ROOT } from '../server/decks'

const args = parseArgs(process.argv.slice(2))
const withSteps = args.has('--steps')
const name = args.positional[0]
if (!name) fail('Aufruf: npm run pdf -- <deck> [--steps]')
if (!isDeckName(name)) fail(`Ungültiger Deck-Name: ${name}`)
const result = await readDeck(name)
if (!result.ok) fail(`decks/${name} ist ungültig – erst "npm run validate -- ${name}"\n${result.issues.map((i) => `  ${i.path || '(Datei)'}: ${i.message}`).join('\n')}`)
const deck = result.deck
const { width, height } = deck.format

const studio = await startStudio()
try {
  const page = await studio.browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1.5 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const images: string[] = []
  let skipped = 0
  for (const slide of deck.slides) {
    if (slide.skip) {
      skipped += 1
      continue
    }
    const shoot = async (step?: number) => {
      await page.goto(renderUrl(studio.base, name, slide.id, step))
      await page.waitForSelector('body[data-ready="1"]', { timeout: 20000 })
      const steps = Number(await page.evaluate(() => document.body.dataset.steps ?? '1'))
      const jpeg = await page.screenshot({ type: 'jpeg', quality: 90 })
      return { steps, data: `data:image/jpeg;base64,${jpeg.toString('base64')}` }
    }
    const first = await shoot(withSteps ? 0 : undefined)
    images.push(first.data)
    if (withSteps) for (let s = 1; s < first.steps; s++) images.push((await shoot(s)).data)
  }

  // Seiten als <img> in einer Druckseite – Seitengröße = Folienformat (96 dpi: 1920 px = 20 Zoll).
  const html = `<!doctype html><meta charset="utf-8"><style>
    @page { size: ${width}px ${height}px; margin: 0 }
    html, body { margin: 0; padding: 0; background: #000 }
    img { display: block; width: ${width}px; height: ${height}px; break-after: page; page-break-after: always }
    img:last-child { break-after: auto; page-break-after: auto }
  </style>${images.map((src) => `<img src="${src}">`).join('')}`
  const printer = await studio.browser.newPage()
  await printer.setContent(html, { waitUntil: 'load' })
  await printer.evaluate(() => Promise.all(Array.from(document.images).map((i) => i.decode().catch(() => {}))))
  const pdf = await printer.pdf({ width: `${width}px`, height: `${height}px`, printBackground: true, preferCSSPageSize: true })
  const dir = path.join(STUDIO_ROOT, 'exports')
  await mkdir(dir, { recursive: true })
  const file = path.join(dir, `${name}.pdf`)
  await writeFile(file, pdf)
  console.log(`✓ ${path.relative(STUDIO_ROOT, file)}  ·  ${images.length} Seite${images.length === 1 ? '' : 'n'}${withSteps ? ' (pro Klick-Schritt)' : ''}, ${width}×${height}, ${(pdf.length / 1024 / 1024).toFixed(1)} MB${skipped ? `  ·  ${skipped} übersprungene Folie${skipped === 1 ? '' : 'n'} ausgelassen` : ''}`)
} finally {
  await studio.close()
}
