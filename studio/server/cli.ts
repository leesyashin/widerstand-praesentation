import { createServer, type ViteDevServer } from 'vite'
import type { Browser } from 'playwright'
import { launchBrowser } from './browser'
import { STUDIO_ROOT } from './decks'

/**
 * Gemeinsames für die Kommandozeilen-Werkzeuge (scripts/*.ts).
 * `valued` = Optionen, die einen Wert nehmen (`--slide intro`); alle anderen `--flag` sind Schalter.
 */
export function parseArgs(argv: string[], valued: string[] = []) {
  const positional: string[] = []
  const flags = new Set<string>()
  const values = new Map<string, string>()
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (!a.startsWith('--')) positional.push(a)
    else if (valued.includes(a)) {
      const v = argv[i + 1]
      if (v === undefined || v.startsWith('--')) fail(`${a} braucht einen Wert`)
      values.set(a, v!)
      i += 1
    } else flags.add(a)
  }
  return { positional, flags, values, has: (f: string) => flags.has(f), get: (o: string) => values.get(o) }
}

/** Meldung auf stderr, Exit-Code 1. */
export function fail(message: string): never {
  console.error(`✗ ${message}`)
  process.exit(1)
}

export type Studio = { base: string; browser: Browser; close: () => Promise<void> }

/** Dev-Server (freier Port) und Chromium für Werkzeuge, die Folien im Browser öffnen (`#/render/…`). */
export async function startStudio(): Promise<Studio> {
  const server: ViteDevServer = await createServer({
    root: STUDIO_ROOT,
    logLevel: 'error',
    server: { port: 0, host: '127.0.0.1' },
  })
  await server.listen()
  const address = server.httpServer?.address()
  const port = typeof address === 'object' && address ? address.port : 5173
  const browser = await launchBrowser()
  return {
    base: `http://127.0.0.1:${port}`,
    browser,
    close: async () => {
      await browser.close()
      await server.close()
    },
  }
}

/** Adresse der nackten Folie für Screenshots. */
export function renderUrl(base: string, deck: string, slideId: string, step?: number): string {
  return `${base}/#/render/${encodeURIComponent(deck)}/${encodeURIComponent(slideId)}${step === undefined ? '' : `/${step}`}`
}
