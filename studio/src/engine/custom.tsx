import type { ComponentType } from 'react'
import type { z } from 'zod'
import type { CustomProps } from './customTypes'

/**
 * Registry der eigenen Komponenten:
 *  - global: studio/custom/*.tsx (für alle Decks)
 *  - pro Deck: studio/decks/<deck>/components/*.tsx (nur in diesem Deck sichtbar, Vorrang vor globalen gleichen Namens)
 * Jede Datei exportiert: default (Komponente), optional `schema` (Zod für props) und `meta`.
 */
export type CustomModule = {
  default: ComponentType<CustomProps<Record<string, unknown>>>
  schema?: z.ZodType
  meta?: { label?: string; description?: string }
}

const modules = import.meta.glob<CustomModule>('../../custom/*.tsx', { eager: true })
// Der Web-Player (server/publish.ts) ersetzt dieses Muster durch den Ordner des einen Decks.
const deckModules = import.meta.glob<CustomModule>('../../decks/*/components/*.tsx', { eager: true })

export const CUSTOM_COMPONENTS: Record<string, CustomModule> = Object.fromEntries(
  Object.entries(modules).map(([file, mod]) => [file.split('/').pop()!.replace(/\.tsx$/, ''), mod]),
)

/** Komponenten je Deck: Deck-Name → Komponentenname → Modul. */
const DECK_COMPONENTS: Record<string, Record<string, CustomModule>> = {}
for (const [file, mod] of Object.entries(deckModules)) {
  const m = /decks\/([^/]+)\/components\/([^/]+)\.tsx$/.exec(file)
  if (m) (DECK_COMPONENTS[m[1]!] ??= {})[m[2]!] = mod
}

/** Komponente für ein custom-Element: erst die des Decks, dann die globale. */
export function findCustomComponent(deckName: string, component: string): CustomModule | undefined {
  return DECK_COMPONENTS[deckName]?.[component] ?? CUSTOM_COMPONENTS[component]
}
