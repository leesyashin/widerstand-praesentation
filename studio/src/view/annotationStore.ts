import { useEffect, useState, useSyncExternalStore } from 'react'
import { api } from '../api/client'
import { onAnnotationsChanged } from '../api/live'
import { mergeAnnotations, type Annotation, type AnnotationFile } from '../schema/annotations'
import type { Issue } from '../schema/issues'

export type AnnotationState = {
  items: Annotation[]
  /** loading = erste Abfrage · ok · saving = Änderungen unterwegs · error = Speichern gescheitert · invalid/offline = Datei nicht lesbar */
  status: 'loading' | 'ok' | 'saving' | 'error' | 'invalid' | 'offline'
  issues: Issue[]
}

const file = (items: Annotation[]): AnnotationFile => ({ version: 1, items })

export function newAnnotationId(existing: Annotation[]): string {
  const taken = new Set(existing.map((a) => a.id))
  for (;;) {
    const id = 'a' + Math.random().toString(36).slice(2, 7)
    if (!taken.has(id)) return id
  }
}

/**
 * Anmerkungen eines Decks im Speicher der App. Änderungen erscheinen sofort und werden im Hintergrund gespeichert.
 * Der Datei-Dienst bzw. das Cloud-Backend liest vor dem Schreiben neu und führt nach `id` zusammen
 * (siehe `mergeAnnotations`); das Ergebnis – inklusive dem, was Claude inzwischen geändert hat – kommt zurück.
 */
export class AnnotationStore {
  private state: AnnotationState = { items: [], status: 'loading', issues: [] }
  private listeners = new Set<() => void>()
  /** Letzter Stand aus der Datei – Grundlage der Zusammenführung. */
  private base: AnnotationFile = file([])
  private pending = 0
  private chain: Promise<void> = Promise.resolve()
  private reloadAfterSave = false
  private disposed = false

  constructor(readonly name: string) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  getSnapshot = () => this.state

  private set(patch: Partial<AnnotationState>) {
    this.state = { ...this.state, ...patch }
    for (const l of this.listeners) l()
  }

  /** Laden und auf Änderungen der Datei lauschen (Claude hakt ab, anderes Gerät speichert). */
  start(): () => void {
    this.disposed = false
    void this.load()
    const off = onAnnotationsChanged(this.name, () => void this.load())
    return () => {
      this.disposed = true
      off()
    }
  }

  async load() {
    if (this.pending > 0) {
      this.reloadAfterSave = true
      return
    }
    const r = await api.getAnnotations(this.name)
    if (this.disposed || this.pending > 0) return
    if (r.ok) {
      this.base = r.value
      this.set({ items: r.value.items, status: 'ok', issues: [] })
    } else {
      this.set({ status: r.status === 0 ? 'offline' : 'invalid', issues: r.issues })
    }
  }

  /** Erneut speichern (nach einem Fehler). */
  retry() {
    this.commit(this.state.items)
  }

  add(annotation: Annotation) {
    this.commit([...this.state.items, annotation])
  }

  update(id: string, change: (a: Annotation) => Annotation) {
    this.commit(this.state.items.map((a) => (a.id === id ? change(a) : a)))
  }

  remove(id: string) {
    this.commit(this.state.items.filter((a) => a.id !== id))
  }

  private commit(items: Annotation[]) {
    if (this.state.status === 'invalid' || this.state.status === 'loading') return
    this.pending++
    this.set({ items, status: 'saving', issues: [] })
    this.chain = this.chain.then(async () => {
      const sent = this.state.items
      const r = await api.saveAnnotations(this.name, file(sent), this.base)
      this.pending--
      if (this.disposed) return
      if (!r.ok) {
        this.set({ status: r.status === 0 ? 'offline' : 'error', issues: r.issues })
        return
      }
      // Was inzwischen lokal dazugekommen ist, bleibt; alles andere kommt aus der zusammengeführten Datei.
      this.base = r.value
      const items = this.pending > 0 ? mergeAnnotations(sent, this.state.items, r.value.items) : r.value.items
      this.set({ items, status: this.pending > 0 ? 'saving' : 'ok', issues: [] })
      if (this.pending === 0 && this.reloadAfterSave) {
        this.reloadAfterSave = false
        void this.load()
      }
    })
  }
}

export function useAnnotations(name: string) {
  const [store] = useState(() => new AnnotationStore(name))
  useEffect(() => store.start(), [store])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return { store, ...state }
}
