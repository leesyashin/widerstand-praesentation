import type { z } from 'zod'
import { AnnotationFile, EMPTY_ANNOTATIONS, mergeAnnotations, serializeAnnotations } from '../../schema/annotations'
import { Brand } from '../../schema/brand'
import { Deck } from '../../schema/deck'
import { fromZod, type Issue } from '../../schema/issues'
import { Theme } from '../../schema/theme'
import type { DeckSummary, Result } from '../client'
import { ANNOTATIONS_CHANGED, BRAND_CHANGED, DECK_CHANGED, TEMPLATES_CHANGED } from '../events'
import { loadConfig } from './config'
import { CloudError, encodeText, Repo } from './github'

/**
 * Die API der App (gleiche Form wie der Datei-Dienst des Dev-Servers), umgesetzt auf dem GitHub-Repo.
 * Geprüft wird hier nur das Schema; Datei-Verweise und Brand-Tokens prüft weiterhin `npm run validate` am Mac.
 */

let repo: Repo | null = null

export function cloudRepo(): Repo {
  const config = loadConfig()
  if (!config) throw new CloudError('Nicht angemeldet', 401)
  if (!repo || repo.config !== config) {
    repo = new Repo(config)
  }
  return repo
}

/** Blob-SHA einer Datei (für Cache-sichere Medien-URLs), falls der Dateibaum schon geladen ist. */
export function assetVersion(path: string): string | undefined {
  return repo?.tree.get(path)?.sha
}

const DECK_NAME = /^[a-z0-9][a-z0-9-]*$/
function fail(err: unknown): Result<never> {
  if (err instanceof CloudError) return { ok: false, status: err.status === 404 ? 404 : err.status || 0, issues: [{ path: '', message: err.message }] }
  return { ok: false, status: 500, issues: [{ path: '', message: (err as Error).message }] }
}

const invalid = (issues: Issue[]): Result<never> => ({ ok: false, status: 422, issues })

async function run<T>(task: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await task()
  } catch (err) {
    return fail(err)
  }
}

async function readJson<S extends z.ZodType>(path: string, schema: S): Promise<Result<z.infer<S>>> {
  const text = await cloudRepo().text(path)
  if (text === null) return { ok: false, status: 404, issues: [{ path: '', message: `${path} fehlt` }] }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (err) {
    return invalid([{ path: '', message: `Kein gültiges JSON: ${(err as Error).message}` }])
  }
  const parsed = schema.safeParse(value)
  return parsed.success ? { ok: true, value: parsed.data } : invalid(fromZod(parsed.error))
}

const json = (value: unknown) => encodeText(JSON.stringify(value, null, 2) + '\n')

function deckNames(): string[] {
  const names = new Set<string>()
  for (const p of cloudRepo().list('decks')) {
    const m = p.match(/^decks\/([^/]+)\/deck\.json$/)
    if (m?.[1] && DECK_NAME.test(m[1])) names.add(m[1])
  }
  return [...names].sort()
}

/** Anmerkungen lesen: fehlende Datei = leere Liste. */
async function readAnnotationsFile(name: string): Promise<Result<AnnotationFile>> {
  const r = await readJson(`decks/${name}/annotations.json`, AnnotationFile)
  return !r.ok && r.status === 404 ? { ok: true, value: EMPTY_ANNOTATIONS } : r
}

export const cloudApi = {
  listDecks: () =>
    run(async () => {
      await cloudRepo().ready()
      const decks = await Promise.all(
        deckNames().map(async (name): Promise<DeckSummary> => {
          const [r, notes] = await Promise.all([readJson(`decks/${name}/deck.json`, Deck), readAnnotationsFile(name)])
          const openNotes = notes.ok ? notes.value.items.filter((a) => a.status === 'open').length : 0
          return r.ok
            ? {
                name,
                title: r.value.title,
                slideCount: r.value.slides.length,
                format: r.value.format,
                meta: r.value.meta,
                description: r.value.description,
                openNotes,
                issues: [],
              }
            : { name, title: name, slideCount: 0, format: null, openNotes, issues: r.issues }
        }),
      )
      return { ok: true, value: decks }
    }),

  getDeck: (name: string) => run(() => readJson(`decks/${name}/deck.json`, Deck)),

  getBrand: () => run(() => readJson('brand/brand.json', Brand)),

  getTheme: (name: string) => run(() => readJson(`templates/themes/${name}.json`, Theme)),

  getAnnotations: (name: string) => run(() => readAnnotationsFile(name)),

  /**
   * Anmerkungen speichern (GitHub-Contents-API, ein Commit). Vor dem Schreiben wird der Branch neu geladen und nach `id`
   * zusammengeführt – so überschreibt Vincents Gerät nichts, was Claude inzwischen abgehakt hat. Ist die Datei zwischen
   * Lesen und Schreiben noch einmal geändert worden (409), beginnt alles von vorn.
   */
  saveAnnotations: (name: string, file: AnnotationFile, base: AnnotationFile) =>
    run(async () => {
      if (!DECK_NAME.test(name)) return invalid([{ path: '', message: `Ungültiger Deck-Name: ${name}` }])
      const parsed = AnnotationFile.safeParse(file)
      if (!parsed.success) return invalid(fromZod(parsed.error))
      const path = `decks/${name}/annotations.json`
      for (let attempt = 0; ; attempt++) {
        await cloudRepo().refresh()
        const current = await readAnnotationsFile(name)
        if (!current.ok) return current
        const items = mergeAnnotations(base.items, parsed.data.items, current.value.items)
        const next: AnnotationFile = { version: 1, items }
        if (items.length === 0 && !cloudRepo().tree.has(path)) return { ok: true, value: next }
        try {
          await cloudRepo().put(path, encodeText(serializeAnnotations(next)), `Studio: Anmerkungen zu ${name}`)
          return { ok: true, value: next }
        } catch (err) {
          const conflict = err instanceof CloudError && (err.status === 409 || err.status === 422)
          if (!conflict || attempt >= 3) throw err
        }
      }
    }),

  /** Probe-Zeiten (decks/<name>/rehearsal.json) – roh, geprüft wird in present/api.ts. */
  getRehearsal: (name: string) =>
    run(async () => {
      const text = await cloudRepo().text(`decks/${name}/rehearsal.json`)
      return { ok: true, value: text ? (JSON.parse(text) as unknown) : null }
    }),

  saveRehearsal: (name: string, rehearsal: unknown) =>
    run(async () => {
      await cloudRepo().put(`decks/${name}/rehearsal.json`, json(rehearsal), `Studio: Probe für ${name}`)
      return { ok: true, value: true as const }
    }),
}

/* ---------- Änderungen von außen: regelmäßig nachsehen statt Live-Events ---------- */

const bus = new EventTarget()
const POLL_MS = 15000
let polling = false

/** Gleiche Ereignisse wie der Dev-Server (src/api/events.ts) – aus den geänderten Pfaden abgeleitet. */
function announce(paths: string[]) {
  const decks = new Set<string>()
  const notes = new Set<string>()
  let brand = false
  let templates = false
  for (const p of paths) {
    const deck = p.match(/^decks\/([^/]+)\//)?.[1]
    if (deck && p.endsWith('/annotations.json')) notes.add(deck)
    else if (deck) decks.add(deck)
    else if (p.startsWith('brand/')) brand = true
    else if (p.startsWith('templates/')) templates = true
  }
  for (const name of decks) bus.dispatchEvent(new CustomEvent(DECK_CHANGED, { detail: { name } }))
  for (const name of notes) bus.dispatchEvent(new CustomEvent(ANNOTATIONS_CHANGED, { detail: { name } }))
  if (brand) bus.dispatchEvent(new CustomEvent(BRAND_CHANGED, { detail: {} }))
  if (templates) bus.dispatchEvent(new CustomEvent(TEMPLATES_CHANGED, { detail: {} }))
}

function startPolling() {
  if (polling) return
  polling = true
  const tick = () => {
    if (document.visibilityState !== 'visible' || !loadConfig()) return
    cloudRepo()
      .refresh()
      .then(announce)
      .catch(() => {})
  }
  setInterval(tick, POLL_MS)
  document.addEventListener('visibilitychange', tick)
}

export function onCloudEvent<T>(event: string, cb: (data: T) => void): () => void {
  startPolling()
  const listener = (e: Event) => cb((e as CustomEvent<T>).detail)
  bus.addEventListener(event, listener)
  return () => bus.removeEventListener(event, listener)
}
