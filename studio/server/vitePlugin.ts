import { createReadStream, existsSync, statSync } from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, ViteDevServer } from 'vite'
import {
  BRAND_DIR,
  DECKS_DIR,
  isDeckName,
  listDeckNames,
  readBrand,
  readLayouts,
  readTheme,
  TEMPLATES_DIR,
  readDeck,
  STUDIO_ROOT,
  summarizeDeck,
} from './decks'
import { listThemes, readBlocks, readDeckTemplates } from './templates'
import { listAssets, listBrandAssets } from './assets'
import { readAnnotations, writeAnnotations } from './annotations'
import { exportPptx } from './pptx'
import { publishDeck } from './publish'
import { ANNOTATIONS_CHANGED, BRAND_CHANGED, DECK_CHANGED, TEMPLATES_CHANGED } from '../src/api/events'

const MAX_BODY = 10 * 1024 * 1024

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('Anfrage zu groß'))
        req.destroy()
      } else chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://studio')
  const parts = url.pathname.split('/').filter(Boolean)
  if (parts[0] !== 'api') return false

  if (parts[1] === 'brand' && parts.length === 2 && req.method === 'GET') {
    const result = await readBrand()
    send(res, result.ok ? 200 : 422, result)
    return true
  }

  if (parts[1] === 'brand' && parts[2] === 'assets' && parts.length === 3 && req.method === 'GET') {
    send(res, 200, { assets: await listBrandAssets() })
    return true
  }

  if (parts[1] === 'themes' && parts.length === 2 && req.method === 'GET') {
    send(res, 200, await listThemes())
    return true
  }

  if (parts[1] === 'blocks' && parts.length === 2 && req.method === 'GET') {
    const entries = await readBlocks()
    send(res, 200, {
      blocks: entries.flatMap((e) => (e.block ? [e.block] : [])),
      issues: entries.flatMap((e) => e.issues.map((i) => ({ ...i, path: `${e.file}: ${i.path}` }))),
    })
    return true
  }

  if (parts[1] === 'templates' && parts.length === 2 && req.method === 'GET') {
    const entries = await readDeckTemplates()
    send(res, 200, {
      templates: entries.flatMap((e) => (e.template ? [e.template] : [])),
      issues: entries.flatMap((e) => e.issues.map((i) => ({ ...i, path: `${e.file}: ${i.path}` }))),
    })
    return true
  }

  if (parts[1] === 'themes' && parts.length === 3 && req.method === 'GET') {
    const result = await readTheme(parts[2] ?? '')
    send(res, result.ok ? 200 : 404, result)
    return true
  }

  if (parts[1] === 'layouts' && parts.length === 2 && req.method === 'GET') {
    const entries = await readLayouts()
    send(res, 200, {
      layouts: entries.flatMap((e) => (e.layout ? [e.layout] : [])),
      issues: entries.flatMap((e) => e.issues.map((i) => ({ ...i, path: `${e.file}: ${i.path}` }))),
    })
    return true
  }

  if (parts[1] === 'decks' && parts.length === 2 && req.method === 'GET') {
    const names = await listDeckNames()
    send(res, 200, { decks: await Promise.all(names.map(summarizeDeck)) })
    return true
  }

  // Medien eines Decks: GET Liste
  if (parts[1] === 'decks' && parts[3] === 'assets' && parts.length === 4 && req.method === 'GET') {
    const name = parts[2] ?? ''
    if (!isDeckName(name)) {
      send(res, 400, { ok: false, issues: [{ path: '', message: `Ungültiger Deck-Name: ${name}` }] })
      return true
    }
    send(res, 200, { assets: await listAssets(name) })
    return true
  }

  // Anmerkungen: GET (fehlende Datei = leere Liste), PUT { annotations, base? } – wird mit dem Dateistand zusammengeführt
  if (parts[1] === 'decks' && parts[3] === 'annotations' && parts.length === 4) {
    const name = parts[2] ?? ''
    if (!isDeckName(name)) {
      send(res, 400, { ok: false, issues: [{ path: '', message: `Ungültiger Deck-Name: ${name}` }] })
      return true
    }
    if (req.method === 'GET') {
      const result = await readAnnotations(name)
      send(res, result.ok ? 200 : 422, result)
      return true
    }
    if (req.method === 'PUT') {
      // Body: { annotations, base? } – oder direkt die Datei ({ version, items }), dann ersetzt sie den Stand.
      let body: { annotations?: unknown; base?: unknown; items?: unknown }
      try {
        body = JSON.parse(await readBody(req)) as typeof body
      } catch (err) {
        send(res, 400, { ok: false, issues: [{ path: '', message: (err as Error).message }] })
        return true
      }
      const result = await writeAnnotations(name, body.annotations ?? body, body.annotations ? body.base : undefined)
      send(res, result.ok ? 200 : 422, result)
      return true
    }
  }

  if (parts[1] === 'decks' && parts.length === 3) {
    const name = parts[2] ?? ''
    if (!isDeckName(name)) {
      send(res, 400, { ok: false, issues: [{ path: '', message: `Ungültiger Deck-Name: ${name}` }] })
      return true
    }
    if (req.method === 'GET') {
      const result = await readDeck(name)
      const missing = !result.ok && result.issues.some((i) => i.message.endsWith('deck.json fehlt'))
      send(res, result.ok ? 200 : missing ? 404 : 422, result)
      return true
    }
  }

  send(res, 404, { ok: false, issues: [{ path: '', message: `Unbekannter Endpunkt: ${req.method} ${url.pathname}` }] })
  return true
}

/**
 * Teilen & Export (Phase 6), brauchen den laufenden Server:
 *   GET  /api/decks/<name>/export.pptx → PowerPoint-Datei (rendert die Folien über #/render)
 *   POST /api/decks/<name>/publish     → baut den Web-Player nach published/<name>/
 */
async function handleShare(server: ViteDevServer, req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const parts = new URL(req.url ?? '/', 'http://studio').pathname.split('/').filter(Boolean)
  if (parts[0] !== 'api' || parts[1] !== 'decks' || parts.length !== 4) return false
  const name = parts[2] ?? ''
  const action = `${req.method} ${parts[3]}`
  if (action !== 'GET export.pptx' && action !== 'POST publish') return false
  if (!isDeckName(name)) {
    send(res, 400, { ok: false, issues: [{ path: '', message: `Ungültiger Deck-Name: ${name}` }] })
    return true
  }
  if (action === 'POST publish') {
    const result = await publishDeck(name)
    if (!result.ok) send(res, 422, result)
    else send(res, 200, { ok: true, dir: path.relative(STUDIO_ROOT, result.dir), files: result.files, bytes: result.bytes })
    return true
  }
  const address = server.httpServer?.address()
  const port = typeof address === 'object' && address ? address.port : 5173
  const result = await exportPptx(name, `http://127.0.0.1:${port}`)
  if (!result.ok) {
    send(res, 422, result)
    return true
  }
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation')
  res.setHeader('Content-Disposition', `attachment; filename="${name}.pptx"`)
  res.setHeader('Cache-Control', 'no-store')
  res.end(result.buffer)
  return true
}

/** Welches Deck betrifft eine geänderte Datei? (deck.json oder ein Asset im Deck-Ordner) */
function deckForFile(file: string): string | null {
  const rel = path.relative(DECKS_DIR, file)
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null
  const name = rel.split(path.sep)[0] ?? ''
  if (rel.endsWith('.tmp')) return null
  return isDeckName(name) ? name : null
}

function watchFiles(server: ViteDevServer) {
  server.watcher.add([DECKS_DIR, BRAND_DIR, TEMPLATES_DIR])
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  // Mehrere Dateiereignisse kurz hintereinander (z. B. Claude oder ein Editor speichert atomar) → ein Event.
  const notify = (event: string, data: Record<string, string>) => {
    const key = event + JSON.stringify(data)
    clearTimeout(timers.get(key))
    timers.set(
      key,
      setTimeout(() => {
        timers.delete(key)
        server.ws.send({ type: 'custom', event, data })
      }, 60),
    )
  }
  const onFile = (file: string) => {
    // Alles im Brand-Ordner (brand.json, Logo, Schriften) betrifft alle Decks.
    if (!path.relative(BRAND_DIR, path.resolve(file)).startsWith('..')) return notify(BRAND_CHANGED, {})
    if (!path.relative(TEMPLATES_DIR, path.resolve(file)).startsWith('..')) return notify(TEMPLATES_CHANGED, {})
    const name = deckForFile(path.resolve(file))
    if (!name) return
    // Anmerkungen ändern sich oft (jedes Antippen) – das Deck selbst muss dafür nicht neu geladen werden.
    if (path.basename(file) === 'annotations.json') notify(ANNOTATIONS_CHANGED, { name })
    else notify(DECK_CHANGED, { name })
  }
  server.watcher.on('add', onFile)
  server.watcher.on('change', onFile)
  server.watcher.on('unlink', onFile)
  server.watcher.on('addDir', onFile)
  server.watcher.on('unlinkDir', onFile)
}

/**
 * HTML-Dateien aus Decks (Element „html“) roh ausliefern: Vite würde sie sonst wie Seiten der App umschreiben
 * (Dev-Client einfügen). Mit CSP sandbox – wie in der gehosteten Version.
 */
function serveDeckHtml(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://studio').pathname)
  if (req.method !== 'GET' || !/^\/(decks|brand)\/.+\.html?$/i.test(pathname)) return next()
  const file = path.resolve(STUDIO_ROOT, pathname.slice(1))
  const inside = [DECKS_DIR, BRAND_DIR].some((dir) => !path.relative(dir, file).startsWith('..'))
  if (!inside || !existsSync(file) || !statSync(file).isFile()) return next()
  res.statusCode = 200
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Security-Policy', 'sandbox allow-scripts allow-forms allow-popups allow-modals allow-pointer-lock')
  createReadStream(file).pipe(res)
}

/** Datei-Dienst für Studio: Decks lesen und Anmerkungen speichern über /api und Live-Updates bei Änderungen von außen. */
export function studioFiles(): Plugin {
  return {
    name: 'studio-files',
    configureServer(server) {
      watchFiles(server)
      server.middlewares.use(serveDeckHtml)
      server.middlewares.use((req, res, next) => {
        handleShare(server, req, res)
          .then((handled) => {
            if (!handled) next()
          })
          .catch((err: Error) => send(res, 500, { ok: false, issues: [{ path: '', message: err.message }] }))
      })
      server.middlewares.use((req, res, next) => {
        handle(req, res)
          .then((handled) => {
            if (!handled) next()
          })
          .catch((err: Error) => send(res, 500, { ok: false, issues: [{ path: '', message: err.message }] }))
      })
    },
  }
}
