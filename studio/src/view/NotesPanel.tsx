import { useState } from 'react'
import type { Annotation } from '../schema/annotations'
import type { Deck } from '../schema/deck'
import { Icon } from '../ui/Icon'
import type { AnnotationState } from './annotationStore'
import { formatDate, placeLabel } from './locate'

/** Liste „Offen / Erledigt“ – Antippen springt zur Folie und öffnet die Anmerkung. */
export function NotesPanel({
  deck,
  items,
  numbers,
  state,
  selectedId,
  onOpen,
  onRetry,
  onClose,
}: {
  deck: Deck
  items: Annotation[]
  numbers: Map<string, number>
  state: AnnotationState
  selectedId: string | null
  onOpen: (a: Annotation) => void
  onRetry: () => void
  onClose: () => void
}) {
  const [tab, setTab] = useState<'open' | 'done'>('open')
  const open = items.filter((a) => a.status === 'open')
  const done = items.filter((a) => a.status === 'done')
  const shown = tab === 'open' ? open : done
  const order = (a: Annotation) => (a.target.type === 'deck' ? -1 : deck.slides.findIndex((s) => s.id === a.slide))
  const sorted = [...shown].sort((a, b) => order(a) - order(b) || a.createdAt.localeCompare(b.createdAt))

  return (
    <aside className="panel material" aria-label="Anmerkungen">
      <header className="panel__head">
        <strong>Anmerkungen</strong>
        <button type="button" className="btn btn--plain btn--icon" onClick={onClose} aria-label="Liste schließen">
          <Icon name="x" />
        </button>
      </header>
      <div className="seg" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'open'} className={tab === 'open' ? 'is-on' : ''} onClick={() => setTab('open')}>
          Offen <span className="seg__count">{open.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'done'} className={tab === 'done' ? 'is-on' : ''} onClick={() => setTab('done')}>
          Erledigt <span className="seg__count">{done.length}</span>
        </button>
      </div>
      <ul className="panel__list">
        {sorted.map((a) => (
          <li key={a.id}>
            <button type="button" className={`note-row ${a.id === selectedId ? 'is-selected' : ''}`} onClick={() => onOpen(a)}>
              <span className={`note-row__num ${a.status === 'done' ? 'is-done' : ''}`}>{numbers.get(a.id)}</span>
              <span className="note-row__body">
                <span className="note-row__place">{placeLabel(deck, a)}</span>
                <span className="note-row__text">{a.text}</span>
                {a.reply && (
                  <span className="reply reply--inline">
                    <strong>Claude</strong> {a.reply}
                  </span>
                )}
                <span className="note-row__date muted">{formatDate(a.createdAt)}</span>
              </span>
            </button>
          </li>
        ))}
        {sorted.length === 0 && (
          <li className="panel__empty muted">
            {tab === 'open' ? (
              <>
                Keine offenen Anmerkungen.
                <br />
                Tippe oben auf „Anmerken“, um eine zu setzen.
              </>
            ) : (
              'Noch nichts erledigt.'
            )}
          </li>
        )}
      </ul>
      <footer className={`panel__foot save save--${state.status}`}>
        {state.status === 'saving' && 'Speichert …'}
        {state.status === 'ok' && 'Gespeichert'}
        {state.status === 'loading' && 'Lädt …'}
        {(state.status === 'error' || state.status === 'offline') && (
          <>
            <span>Nicht gespeichert{state.issues[0] ? `: ${state.issues[0].message}` : ''}</span>
            <button type="button" className="btn" onClick={onRetry}>
              Erneut versuchen
            </button>
          </>
        )}
        {state.status === 'invalid' && <span>annotations.json ist ungültig: {state.issues[0]?.message}</span>}
      </footer>
    </aside>
  )
}
