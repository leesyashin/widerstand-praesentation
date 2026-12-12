import { z } from 'zod'

/**
 * Anmerkungen zu einem Deck – eigene Datei decks/<name>/annotations.json (neben deck.json).
 * Vincent legt sie in der Ansicht an, Claude arbeitet sie ab (`npm run notes`) und hakt sie mit einer kurzen Antwort ab.
 * Pin-Koordinaten sind logische Pixel der Folie (wie `frame`). Element-IDs von Master-Elementen tragen den
 * Präfix `master--` (so heißen sie auch in der aufgelösten Folie).
 */
export const AnnotationTarget = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('pin'), x: z.number(), y: z.number() }),
  z.strictObject({ type: z.literal('element'), element: z.string().min(1) }),
  /** Notiz zur ganzen Folie. */
  z.strictObject({ type: z.literal('slide') }),
  /** Notiz zum ganzen Deck (ohne Folie). */
  z.strictObject({ type: z.literal('deck') }),
])

export const Annotation = z
  .strictObject({
    id: z.string().min(1),
    /** Folien-ID – bei Notizen zum Deck leer. */
    slide: z.string().min(1).optional(),
    target: AnnotationTarget,
    text: z.string().min(1),
    /** ISO-Zeitpunkt, z. B. 2026-12-12T10:15:00.000Z */
    createdAt: z.string().min(1),
    status: z.enum(['open', 'done']),
    /** Claudes kurze Antwort: was wurde geändert? */
    reply: z.string().optional(),
    doneAt: z.string().optional(),
  })
  .superRefine((a, ctx) => {
    if (a.target.type !== 'deck' && !a.slide) {
      ctx.addIssue({ code: 'custom', path: ['slide'], message: `Anmerkungen vom Typ "${a.target.type}" brauchen eine Folien-ID` })
    }
  })

export const AnnotationFile = z
  .strictObject({
    $schema: z.string().optional(),
    version: z.literal(1),
    items: z.array(Annotation),
  })
  .superRefine((file, ctx) => {
    const ids = new Set<string>()
    file.items.forEach((a, i) => {
      if (ids.has(a.id)) ctx.addIssue({ code: 'custom', path: ['items', i, 'id'], message: `Anmerkungs-ID "${a.id}" ist doppelt` })
      ids.add(a.id)
    })
  })

export type AnnotationTarget = z.infer<typeof AnnotationTarget>
export type Annotation = z.infer<typeof Annotation>
export type AnnotationFile = z.infer<typeof AnnotationFile>

export const EMPTY_ANNOTATIONS: AnnotationFile = { version: 1, items: [] }

/** Verweis auf das JSON-Schema (relativ zu decks/<name>/annotations.json). */
export const ANNOTATIONS_SCHEMA_REF = '../../src/schema/annotations.schema.json'

const FIELDS = ['slide', 'target', 'text', 'createdAt', 'status', 'reply', 'doneAt'] as const

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/**
 * Dreiwege-Zusammenführung nach `id`.
 * - `base`: Stand, den der Schreibende zuletzt gesehen hat · `mine`: sein gewünschter Stand · `theirs`: aktueller Stand in der Datei.
 * - Was nur der Schreibende geändert hat, gilt; was nur in der Datei geändert wurde (z. B. von Claude abgehakt), bleibt.
 * - Haben beide dasselbe Feld geändert, gewinnt der Schreibende.
 * - Gelöscht ist, was der Schreibende gelöscht hat – oder was in der Datei gelöscht wurde und er nicht angefasst hat.
 */
export function mergeAnnotations(base: Annotation[], mine: Annotation[], theirs: Annotation[]): Annotation[] {
  const byId = (list: Annotation[]) => new Map(list.map((a) => [a.id, a]))
  const b = byId(base)
  const m = byId(mine)
  const t = byId(theirs)
  const out: Annotation[] = []
  const done = new Set<string>()

  // Reihenfolge: erst die Datei (Claudes Reihenfolge bleibt), dann neue Einträge des Schreibenden.
  const order = [...theirs.map((a) => a.id), ...mine.map((a) => a.id), ...base.map((a) => a.id)]
  for (const id of order) {
    if (done.has(id)) continue
    done.add(id)
    const bb = b.get(id)
    const mm = m.get(id)
    const tt = t.get(id)
    if (!mm) {
      // Vom Schreibenden gelöscht (oder nie gehabt, dann kommt es neu aus der Datei).
      if (bb) continue
      if (tt) out.push(tt)
      continue
    }
    if (!tt) {
      // In der Datei gelöscht: nur behalten, wenn der Schreibende es inzwischen geändert hat oder es neu ist.
      if (!bb || !same(bb, mm)) out.push(mm)
      continue
    }
    if (!bb) {
      out.push(mm)
      continue
    }
    const merged: Annotation = { ...tt }
    for (const f of FIELDS) {
      if (same(mm[f], bb[f])) continue
      if (mm[f] === undefined) delete merged[f]
      else (merged as Record<string, unknown>)[f] = mm[f]
    }
    out.push(merged)
  }
  return out
}

export function serializeAnnotations(file: AnnotationFile): string {
  return JSON.stringify({ $schema: ANNOTATIONS_SCHEMA_REF, ...file }, null, 2) + '\n'
}
