import { useEffect, useRef, useState } from 'react'
import type { Annotation } from '../schema/annotations'
import { Icon } from '../ui/Icon'
import { formatDate } from './locate'

/** Neue oder bestehende Anmerkung bearbeiten – ein Textfeld, große Knöpfe. */
export function Composer({
  place,
  annotation,
  swap,
  onSave,
  onDelete,
  onReopen,
  onCancel,
}: {
  /** Wo die Anmerkung sitzt, z. B. „Folie 3 · „Headline““. */
  place: string
  /** Bestehende Anmerkung (Bearbeiten) – sonst neu. */
  annotation?: Annotation
  /** Angebot, statt des Elements einen Pin an die getippte Stelle zu setzen (oder umgekehrt). */
  swap?: { label: string; onSwap: () => void }
  onSave: (text: string) => void
  onDelete?: () => void
  onReopen?: () => void
  onCancel: () => void
}) {
  const [text, setText] = useState(annotation?.text ?? '')
  const [confirm, setConfirm] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const done = annotation?.status === 'done'
  const trimmed = text.trim()
  const changed = !annotation || trimmed !== annotation.text

  useEffect(() => {
    // Neu: gleich tippen können. Bestehend (z. B. auf dem Handy): nicht gleich die Tastatur aufklappen.
    if (!annotation) field.current?.focus({ preventScroll: true })
  }, [annotation])

  return (
    <section className="composer" aria-label={annotation ? 'Anmerkung bearbeiten' : 'Neue Anmerkung'}>
      <header className="composer__head">
        <span className="composer__place">
          <Icon name={annotation ? 'comment' : 'pin'} size={14} />
          {place}
        </span>
        {swap && (
          <button type="button" className="chip" onClick={swap.onSwap}>
            {swap.label}
          </button>
        )}
        <button type="button" className="btn btn--plain btn--icon composer__close" onClick={onCancel} aria-label="Schließen">
          <Icon name="x" />
        </button>
      </header>
      {annotation && (
        <p className="composer__meta muted">
          {done ? 'Erledigt' : 'Offen'} · angelegt {formatDate(annotation.createdAt)}
          {annotation.doneAt && ` · erledigt ${formatDate(annotation.doneAt)}`}
        </p>
      )}
      <textarea
        ref={field}
        className="field composer__text"
        rows={3}
        value={text}
        placeholder="Was soll anders werden?"
        aria-label="Text der Anmerkung"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && trimmed && changed) onSave(trimmed)
        }}
      />
      {annotation?.reply && (
        <div className="reply">
          <strong>Claude</strong>
          <p>{annotation.reply}</p>
        </div>
      )}
      <div className="composer__actions">
        {annotation && onDelete && (
          <button
            type="button"
            className={`btn btn--tall btn--danger ${confirm ? 'is-confirm' : ''}`}
            onClick={() => (confirm ? onDelete() : setConfirm(true))}
            onBlur={() => setConfirm(false)}
          >
            <Icon name="trash" size={14} /> {confirm ? 'Wirklich löschen' : 'Löschen'}
          </button>
        )}
        {done && onReopen && (
          <button type="button" className="btn btn--tall" onClick={onReopen}>
            <Icon name="undo" size={14} /> Wieder öffnen
          </button>
        )}
        <span className="composer__spacer" />
        <button type="button" className="btn btn--tall" onClick={onCancel}>
          {annotation ? 'Schließen' : 'Abbrechen'}
        </button>
        <button type="button" className="btn btn--tall btn--primary" disabled={!trimmed || !changed} onClick={() => onSave(trimmed)}>
          {annotation ? 'Ändern' : 'Speichern'}
        </button>
      </div>
    </section>
  )
}
