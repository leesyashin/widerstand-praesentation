import { useContext, type CSSProperties, type MouseEvent } from 'react'
import { StageScaleContext } from '../engine/Stage'
import type { Annotation, AnnotationTarget } from '../schema/annotations'
import type { Deck, Slide } from '../schema/deck'
import { findElement } from './locate'

export type Marked = { annotation: Annotation; number: number }

/** Was gerade angelegt wird – nur zum Hervorheben auf der Folie. */
export type DraftMark = { target: AnnotationTarget }

/**
 * Anmerkungen als Overlay in Folien-Koordinaten über der Folie: nummerierte Pins, umrahmte Elemente, Notizen zur Folie.
 * Größen werden durch den Bühnen-Zoom geteilt, damit Pins auf jedem Gerät gleich groß (und gut antippbar) bleiben.
 */
export function AnnotationLayer({
  deck,
  slide,
  marks,
  draft,
  selectedId,
  interactive,
  showMarks,
  onPoint,
  onSelect,
}: {
  /** Unaufgelöstes Deck und Folie (Master-Elemente werden über `findElement` gefunden). */
  deck: Deck
  slide: Slide
  marks: Marked[]
  draft: DraftMark | null
  selectedId: string | null
  /** Anmerkungsmodus: Tippen auf die Folie legt eine Anmerkung an. */
  interactive: boolean
  showMarks: boolean
  onPoint: (x: number, y: number) => void
  onSelect: (id: string) => void
}) {
  const scale = useContext(StageScaleContext)
  const px = (n: number) => n / scale
  // Auf kleinen Bildschirmen etwas kleiner (die Trefferfläche bleibt über ::after groß genug).
  const size = px(scale < 0.45 ? 26 : 32)
  const { width, height } = deck.format

  const tap = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onPoint(((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * height)
  }

  const frameStyle = (id: string): CSSProperties | null => {
    const el = findElement(deck, slide, id)
    if (!el) return null
    const { x, y, w, h, rotation } = el.frame
    return { left: x, top: y, width: w, height: h, transform: rotation ? `rotate(${rotation}deg)` : undefined }
  }

  // Notizen zur ganzen Folie: Marken oben links in einer Reihe.
  let slideNotes = 0

  return (
    <div className="notes" style={{ '--note-size': `${size}px`, '--note-line': `${px(3)}px`, '--note-gap': `${px(6)}px` } as CSSProperties}>
      {interactive && <div className="notes__catch" onClick={tap} />}
      {draft?.target.type === 'element' && (
        <div className="notes__frame notes__frame--draft" style={frameStyle(draft.target.element) ?? { display: 'none' }} />
      )}
      {draft?.target.type === 'pin' && <span className="notes__pin notes__pin--draft" style={{ left: draft.target.x, top: draft.target.y }} />}
      {showMarks &&
        marks.map(({ annotation: a, number }) => {
          const state = `${a.status === 'done' ? 'is-done' : 'is-open'} ${a.id === selectedId ? 'is-selected' : ''}`
          let at: { left: number; top: number } | null = null
          let frame: CSSProperties | null = null
          if (a.target.type === 'pin') at = { left: a.target.x, top: a.target.y }
          else if (a.target.type === 'element') {
            frame = frameStyle(a.target.element)
            // Marke an der oberen linken Ecke, knapp außerhalb – so verdeckt sie den Text nicht.
            if (frame) at = { left: Math.max(size * 0.7, Number(frame.left) - size * 0.3), top: Math.max(size * 0.7, Number(frame.top) - size * 0.3) }
          }
          if (a.target.type === 'slide') at = { left: size * 0.9 + slideNotes++ * size * 1.25, top: size * 0.9 }
          if (!at) return null
          return (
            <span key={a.id}>
              {frame && <div className={`notes__frame ${state}`} style={frame} />}
              <button
                type="button"
                className={`notes__pin ${state} ${a.target.type === 'slide' ? 'is-slide' : ''}`}
                style={at}
                aria-label={`Anmerkung ${number}: ${a.text}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelect(a.id)
                }}
              >
                {number}
              </button>
            </span>
          )
        })}
    </div>
  )
}
