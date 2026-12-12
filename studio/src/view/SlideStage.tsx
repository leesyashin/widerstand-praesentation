import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { SlideView } from '../engine/SlideView'
import { Stage } from '../engine/Stage'
import { createSlideTimeline, type SlideTimeline } from '../engine/timeline'
import type { Deck, Slide } from '../schema/deck'

/** „Bis zum Ende“ – wird auf die Zahl der Schritte der Folie begrenzt. */
export const END = Number.MAX_SAFE_INTEGER

/**
 * Große Folie in der Ansicht. `step` = Zustand nach so vielen Klicks (0 = nach dem Automatik-Schritt beim Betreten).
 * Ein Schritt weiter spielt die Animation ab, alles andere springt direkt zum Zustand. `children` (z. B. Anmerkungen)
 * liegen in Folien-Koordinaten über der Folie.
 */
export function SlideStage({
  deck,
  name,
  slide,
  step,
  onTotal,
  children,
}: {
  deck: Deck
  name: string
  /** Aufgelöste Folie (mit Master-Elementen). */
  slide: Slide
  step: number
  /** Anzahl der Klick-Schritte dieser Folie (ohne den Automatik-Schritt). */
  onTotal: (total: number) => void
  children?: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const timeline = useRef<SlideTimeline | null>(null)
  const shown = useRef(-1)

  useLayoutEffect(() => {
    const root = ref.current?.querySelector<HTMLElement>(':scope > .slide')
    if (!root) return
    const tl = createSlideTimeline(root, slide)
    timeline.current = tl
    shown.current = -1
    onTotal(tl.steps.length - 1)
    return () => {
      tl.kill()
      timeline.current = null
    }
  }, [slide, onTotal])

  useLayoutEffect(() => {
    const tl = timeline.current
    if (!tl) return
    const target = Math.min(step, tl.steps.length - 1)
    if (target === shown.current) return
    if (target === shown.current + 1) tl.play(target)
    else tl.seek(target)
    shown.current = target
  }, [step, slide])

  return (
    <Stage format={deck.format} className="view__stage">
      <div className="view__layer" ref={ref}>
        <SlideView slide={slide} deckName={name} mode="view" width={deck.format.width} height={deck.format.height} />
      </div>
      {children}
    </Stage>
  )
}
