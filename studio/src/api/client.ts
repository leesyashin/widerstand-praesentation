import type { AnnotationFile } from '../schema/annotations'
import type { Brand } from '../schema/brand'
import type { Deck } from '../schema/deck'
import type { Issue } from '../schema/issues'
import type { Theme } from '../schema/theme'
import { assetVersion, cloudApi } from './cloud/backend'
import { CLOUD } from './cloud/config'

export type Result<T> = { ok: true; value: T } | { ok: false; status: number; issues: Issue[] }

export type DeckSummary = {
  name: string
  title: string
  slideCount: number
  format: Deck['format'] | null
  meta?: Deck['meta']
  description?: string
  /** Offene Anmerkungen. */
  openNotes: number
  issues: Issue[]
}

type Body = { ok?: boolean; issues?: Issue[] } & Record<string, unknown>

async function request<T>(url: string, pick: (body: Body) => T, init?: RequestInit): Promise<Result<T>> {
  try {
    const res = await fetch(url, { cache: 'no-store', ...init })
    const body = (await res.json()) as Body
    if (res.ok) return { ok: true, value: pick(body) }
    return { ok: false, status: res.status, issues: body.issues ?? [] }
  } catch (err) {
    return { ok: false, status: 0, issues: [{ path: '', message: `Server nicht erreichbar: ${(err as Error).message}` }] }
  }
}

/** Web-Player (npm run publish): Deck, Brand-Kit und Theme stecken fest im Build – ohne Datei-Dienst. */
export type Bundle = { name: string; deck: Deck; brand: Brand; theme: Theme | null }

let bundle: Bundle | null = null

export function setBundle(value: Bundle) {
  bundle = value
}

const fixed = <T>(value: T): Promise<Result<T>> => Promise.resolve({ ok: true, value })

/** Datei-Dienst des Dev-Servers (server/vitePlugin.ts). Die App liest nur – geschrieben werden Anmerkungen (und Probe-Zeiten). */
const localApi = {
  listDecks: () => request('/api/decks', (b) => b.decks as DeckSummary[]),
  getDeck: (name: string) => request(`/api/decks/${encodeURIComponent(name)}`, (b) => b.deck as Deck),
  getBrand: () => request('/api/brand', (b) => b.brand as Brand),
  getTheme: (name: string) => request(`/api/themes/${encodeURIComponent(name)}`, (b) => b.theme as Theme),
  /** Fehlende Datei = leere Liste. */
  getAnnotations: (name: string) =>
    request(`/api/decks/${encodeURIComponent(name)}/annotations`, (b) => b.annotations as AnnotationFile),
  /**
   * Speichert Anmerkungen: `file` = gewünschter Stand, `base` = Stand, den die App zuletzt gesehen hat.
   * Der Server liest vor dem Schreiben neu und führt nach `id` zusammen – das Ergebnis kommt zurück.
   */
  saveAnnotations: (name: string, file: AnnotationFile, base: AnnotationFile) =>
    request(`/api/decks/${encodeURIComponent(name)}/annotations`, (b) => b.annotations as AnnotationFile, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ annotations: file, base }),
    }),
}

/** Gehostete App (Phase 7) speichert im GitHub-Repo, sonst der Dev-Server. Der Web-Player hat alles eingebaut. */
const backend: typeof localApi = CLOUD ? cloudApi : localApi

export const api: typeof localApi = {
  ...backend,
  getDeck: (name) => (bundle ? fixed(bundle.deck) : backend.getDeck(name)),
  getBrand: () => (bundle ? fixed(bundle.brand) : backend.getBrand()),
  getTheme: (name) => (bundle?.theme ? fixed(bundle.theme) : backend.getTheme(name)),
}

/**
 * URL einer Datei: "assets/foto.jpg" → "/decks/<name>/assets/foto.jpg",
 * "brand/logo.svg" → "/brand/logo.svg". Im Web-Player relativ ("./decks/…"), damit er in jedem Unterordner läuft.
 */
export function assetUrl(deckName: string, src: string): string {
  const path = src.split('/').map(encodeURIComponent).join('/')
  const base = import.meta.env.BASE_URL
  const url = src.startsWith('brand/') ? `${base}${path}` : `${base}decks/${encodeURIComponent(deckName)}/${path}`
  if (!CLOUD || bundle) return url
  // Unterwegs lädt der Service Worker (public/sw.js) die Datei aus dem Repo – über die Blob-SHA dauerhaft im Cache.
  const version = assetVersion(src.startsWith('brand/') ? src : `decks/${deckName}/${src}`)
  return version ? `${url}?v=${version}` : url
}
