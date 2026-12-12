import { existsSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  Annotation,
  AnnotationFile,
  EMPTY_ANNOTATIONS,
  mergeAnnotations,
  serializeAnnotations,
} from '../src/schema/annotations'
import { fromZod, type Issue } from '../src/schema/issues'
import { DECKS_DIR, isDeckName } from './decks'
import { parseJsonText, writeAtomic } from './fsSafe'

export type AnnotationsResult = { ok: true; annotations: AnnotationFile } | { ok: false; issues: Issue[] }

export function annotationsPath(name: string): string {
  if (!isDeckName(name)) throw new Error(`Ungültiger Deck-Name: ${name}`)
  return path.join(DECKS_DIR, name, 'annotations.json')
}

/** Fehlende Datei = leere Liste. */
export async function readAnnotations(name: string): Promise<AnnotationsResult> {
  const file = annotationsPath(name)
  if (!existsSync(file)) return { ok: true, annotations: EMPTY_ANNOTATIONS }
  let value: unknown
  try {
    value = parseJsonText(await readFile(file, 'utf8'))
  } catch (err) {
    return { ok: false, issues: [{ path: '', message: `Kein gültiges JSON: ${(err as Error).message}` }] }
  }
  const parsed = AnnotationFile.safeParse(value)
  return parsed.success ? { ok: true, annotations: parsed.data } : { ok: false, issues: fromZod(parsed.error) }
}

/** Schreibzugriffe pro Deck nacheinander: lesen → zusammenführen → schreiben darf sich nicht überschneiden. */
const queues = new Map<string, Promise<unknown>>()

function serial<T>(name: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(name) ?? Promise.resolve()).then(task, task)
  queues.set(
    name,
    run.catch(() => {}),
  )
  return run
}

/**
 * Schreibt Anmerkungen. Vor dem Schreiben wird die Datei neu gelesen und nach `id` mit dem gewünschten Stand
 * zusammengeführt (siehe `mergeAnnotations`), damit parallele Änderungen – z. B. von Claude abgehakt – nicht verloren gehen.
 * `base` = Stand, den der Schreibende zuletzt gesehen hat; fehlt er, ersetzt `value` den aktuellen Stand.
 */
export function writeAnnotations(name: string, value: unknown, baseValue?: unknown): Promise<AnnotationsResult> {
  return serial(name, async () => {
    const mine = AnnotationFile.safeParse(value)
    if (!mine.success) return { ok: false, issues: fromZod(mine.error) }
    const baseParsed = baseValue === undefined ? null : AnnotationFile.safeParse(baseValue)
    if (baseParsed && !baseParsed.success) return { ok: false, issues: fromZod(baseParsed.error) }
    const current = await readAnnotations(name)
    if (!current.ok) return current
    const base = baseParsed?.success ? baseParsed.data.items : current.annotations.items
    const items = mergeAnnotations(base, mine.data.items, current.annotations.items)
    const next: AnnotationFile = { version: 1, items }
    const file = annotationsPath(name)
    if (items.length === 0 && !existsSync(file)) return { ok: true, annotations: next }
    await mkdir(path.dirname(file), { recursive: true })
    await writeAtomic(file, serializeAnnotations(next))
    return { ok: true, annotations: next }
  })
}

/** Ändert einzelne Anmerkungen (für `npm run notes`) – ebenfalls mit frischem Lesen direkt vor dem Schreiben. */
export function updateAnnotation(name: string, id: string, change: (a: Annotation) => Annotation): Promise<AnnotationsResult & { found?: boolean }> {
  return serial(name, async () => {
    const current = await readAnnotations(name)
    if (!current.ok) return current
    const index = current.annotations.items.findIndex((a) => a.id === id)
    if (index < 0) return { ...current, found: false }
    const items = current.annotations.items.map((a, i) => (i === index ? change(a) : a))
    const next: AnnotationFile = { version: 1, items }
    const checked = AnnotationFile.safeParse(next)
    if (!checked.success) return { ok: false, issues: fromZod(checked.error) }
    await writeAtomic(annotationsPath(name), serializeAnnotations(next))
    return { ok: true, annotations: next, found: true }
  })
}
