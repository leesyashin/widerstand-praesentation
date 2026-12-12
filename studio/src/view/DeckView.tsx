import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CLOUD } from '../api/cloud/config'
import { useDeck } from '../api/live'
import { href, navigate } from '../app/route'
import { resolveDeck } from '../engine/masters'
import { SlideView } from '../engine/SlideView'
import { Stage } from '../engine/Stage'
import { ThemeScope } from '../engine/ThemeScope'
import { PROBE_KEY } from '../present/api'
import { openPresenter } from '../present/Present'
import type { Annotation, AnnotationTarget } from '../schema/annotations'
import type { Deck } from '../schema/deck'
import type { Issue } from '../schema/issues'
import { Icon } from '../ui/Icon'
import { IssueList } from '../ui/IssueList'
import { AnnotationLayer, type Marked } from './AnnotationLayer'
import { newAnnotationId, useAnnotations } from './annotationStore'
import { Composer } from './Composer'
import { elementLabel, findElement, hitElement, placeLabel, slideTitle } from './locate'
import { NotesPanel } from './NotesPanel'
import { END, SlideStage } from './SlideStage'
import { ShareMenu } from './ShareMenu'
import './DeckView.css'

/** Deck-Ansicht (#/deck/<name>/<folie>): Folie groß, Folienleiste, Builds durchklicken, Anmerkungen. */
export function DeckView({ name, slideId, brandIssues }: { name: string; slideId?: string; brandIssues: Issue[] }) {
  const live = useDeck(name)
  const raw = live.value
  if (!raw) {
    return (
      <main className="view view--empty">
        <a className="btn btn--plain" href={href({ page: 'decks' })}>
          <Icon name="chevronLeft" /> Sammlung
        </a>
        {live.status === 'loading' ? (
          <p className="muted">Lädt …</p>
        ) : live.status === 'missing' ? (
          <p>Das Deck „{name}“ gibt es nicht.</p>
        ) : (
          <IssueList title={`decks/${name}/deck.json`} issues={live.issues} />
        )}
      </main>
    )
  }
  return (
    <ThemeScope theme={raw.theme} intensity={raw.intensity} textStyles={raw.textStyles} colors={raw.colors}>
      <View raw={raw} name={name} slideId={slideId} issues={[...brandIssues, ...live.issues]} />
    </ThemeScope>
  )
}

type Sheet =
  | { kind: 'new'; slide?: string; target: AnnotationTarget; point?: { x: number; y: number }; hit?: string }
  | { kind: 'edit'; id: string }

const compactPanel = () => window.matchMedia('(max-width: 1099px), (orientation: portrait)').matches

function View({ raw, name, slideId, issues }: { raw: Deck; name: string; slideId?: string; issues: Issue[] }) {
  const deck = useMemo(() => resolveDeck(raw), [raw])
  const notes = useAnnotations(name)
  const items = notes.items
  const found = raw.slides.findIndex((s) => s.id === slideId)
  const index = found >= 0 ? found : 0
  const slide = raw.slides[index]!
  const rslide = deck.slides[index]!

  // Schritt gehört zur Folie: wechselt die Folie (auch über die Adresse), beginnt es wieder bei 0.
  const [pos, setPos] = useState({ id: slide.id, step: 0 })
  const [total, setTotal] = useState(0)
  const step = Math.min(pos.id === slide.id ? pos.step : 0, total)
  const [annotate, setAnnotate] = useState(false)
  const [panel, setPanel] = useState(false)
  const [sheet, setSheet] = useState<Sheet | null>(null)

  const numbers = useMemo(() => new Map(items.map((a, i) => [a.id, i + 1])), [items])
  const openCount = items.filter((a) => a.status === 'open').length
  const openBySlide = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of items) if (a.status === 'open' && a.slide) m.set(a.slide, (m.get(a.slide) ?? 0) + 1)
    return m
  }, [items])
  const marks: Marked[] = items.flatMap((a) =>
    a.slide === slide.id && a.target.type !== 'deck' ? [{ annotation: a, number: numbers.get(a.id) ?? 0 }] : [],
  )

  const goTo = useCallback(
    (i: number, at: 'start' | 'end' = 'start') => {
      const target = raw.slides[i]
      if (!target) return
      setPos({ id: target.id, step: at === 'end' ? END : 0 })
      navigate({ page: 'deck', name, slideId: target.id }, true)
    },
    [raw.slides, name],
  )

  const next = useCallback(() => {
    if (step < total) setPos({ id: slide.id, step: step + 1 })
    else if (index < raw.slides.length - 1) goTo(index + 1)
  }, [step, total, slide.id, index, raw.slides.length, goTo])

  const prev = useCallback(() => {
    if (step > 0) setPos({ id: slide.id, step: step - 1 })
    else if (index > 0) goTo(index - 1, 'end')
  }, [step, slide.id, index, goTo])

  // Tastatur: Pfeile und Leertaste wie in der Präsentation, Esc schließt.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (sheet) setSheet(null)
        else if (annotate) setAnnotate(false)
        else if (panel) setPanel(false)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select')) return
      if (annotate || sheet) return
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) next()
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) prev()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [annotate, sheet, panel, next, prev])

  // Wischen und Tippen auf der Folie (nicht im Anmerkungsmodus): links = weiter, rechts = zurück, Tippen = weiter.
  const touch = useRef<{ x: number; y: number } | null>(null)
  const swipedAt = useRef(0)

  // Aktive Folie in der Leiste sichtbar halten.
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    strip.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [index])

  /* ---------- Anmerken ---------- */

  const onPoint = (x: number, y: number) => {
    const hit = hitElement(raw, slide, x, y)
    setSheet(
      hit
        ? { kind: 'new', slide: slide.id, target: { type: 'element', element: hit.id }, point: { x, y }, hit: hit.id }
        : { kind: 'new', slide: slide.id, target: { type: 'pin', x: Math.round(x), y: Math.round(y) }, point: { x, y } },
    )
  }

  const note = (kind: 'slide' | 'deck') =>
    setSheet(kind === 'slide' ? { kind: 'new', slide: slide.id, target: { type: 'slide' } } : { kind: 'new', target: { type: 'deck' } })

  const save = (text: string) => {
    if (!sheet) return
    if (sheet.kind === 'new') {
      const a: Annotation = {
        id: newAnnotationId(items),
        ...(sheet.slide ? { slide: sheet.slide } : {}),
        target: sheet.target,
        text,
        createdAt: new Date().toISOString(),
        status: 'open',
      }
      notes.store.add(a)
    } else {
      notes.store.update(sheet.id, (a) => ({ ...a, text }))
    }
    setSheet(null)
  }

  const openNote = (a: Annotation) => {
    if (a.slide) {
      const i = raw.slides.findIndex((s) => s.id === a.slide)
      if (i >= 0 && i !== index) goTo(i, 'end')
    }
    setSheet({ kind: 'edit', id: a.id })
    if (compactPanel()) setPanel(false)
  }

  const editing = sheet?.kind === 'edit' ? items.find((a) => a.id === sheet.id) : undefined
  const sheetPlace = (): string => {
    if (!sheet) return ''
    if (editing) return placeLabel(raw, editing)
    if (sheet.kind !== 'new') return ''
    return placeLabel(raw, { id: '', slide: sheet.slide, target: sheet.target, text: '-', createdAt: '', status: 'open' })
  }
  const swap =
    sheet?.kind === 'new' && sheet.point && sheet.hit
      ? sheet.target.type === 'element'
        ? {
            label: 'Stattdessen Pin setzen',
            onSwap: () => setSheet({ ...sheet, target: { type: 'pin', x: Math.round(sheet.point!.x), y: Math.round(sheet.point!.y) } }),
          }
        : { label: `Stattdessen ${elementLabel(findElement(raw, slide, sheet.hit)!)}`, onSwap: () => setSheet({ ...sheet, target: { type: 'element', element: sheet.hit! } }) }
      : undefined

  /* ---------- Bühne ---------- */

  const present = () => navigate({ page: 'present', name, slideId: slide.id })
  const presenter = (probe: boolean) => {
    if (probe) localStorage.setItem(PROBE_KEY, JSON.stringify({ deck: name, at: Date.now() }))
    if (window.matchMedia('(pointer: coarse)').matches) navigate({ page: 'presenter', name, slideId: slide.id })
    else openPresenter(name, slide.id)
  }

  const showMarks = annotate || panel || sheet !== null
  const failed = notes.status === 'error' || notes.status === 'offline'
  const dots = Array.from({ length: total + 1 }, (_, i) => i)

  return (
    <div className={`view ${panel ? 'has-panel' : ''} ${annotate ? 'is-annotating' : ''}`}>
      <header className="view__bar material">
        <a className="btn btn--plain btn--tall view__back" href={href({ page: 'decks' })}>
          <Icon name="chevronLeft" /> <span>Sammlung</span>
        </a>
        <div className="view__title">
          <strong>{raw.title}</strong>
          <span className="muted">
            Folie {index + 1} von {raw.slides.length} · {slideTitle(slide)}
          </span>
        </div>
        <nav className="view__actions" aria-label="Aktionen">
          <button type="button" className={`act ${annotate ? 'is-on' : ''}`} aria-pressed={annotate} onClick={() => { setAnnotate((a) => !a); setSheet(null) }}>
            <Icon name="pin" size={20} />
            <span>Anmerken</span>
          </button>
          <button type="button" className={`act ${panel ? 'is-on' : ''}`} aria-pressed={panel} onClick={() => setPanel((p) => !p)}>
            <Icon name="list" size={20} />
            <span>Anmerkungen</span>
            {openCount > 0 && <b className="note-badge">{openCount}</b>}
          </button>
          <button type="button" className="act" onClick={() => presenter(false)} title="Referentenansicht: Notizen, Timer, Handy-Fernbedienung">
            <Icon name="screen" size={20} />
            <span>Referent</span>
          </button>
          <button type="button" className="act" onClick={() => presenter(true)} title="Probe starten: misst die Zeit pro Folie">
            <Icon name="clock" size={20} />
            <span>Proben</span>
          </button>
          {!CLOUD && <ShareMenu name={name} />}
        </nav>
        <button type="button" className="btn btn--tall btn--primary view__present" onClick={present}>
          <Icon name="play" size={12} /> <span>Präsentieren</span>
        </button>
      </header>

      <main className="view__main">
        {issues.length > 0 && <IssueList title="Hinweis" issues={issues} />}
        <div
          className={`view__canvas ${annotate ? 'is-annotating' : ''}`}
          onTouchStart={(e) => {
            const t = e.touches[0]
            touch.current = t ? { x: t.clientX, y: t.clientY } : null
          }}
          onTouchEnd={(e) => {
            const start = touch.current
            const t = e.changedTouches[0]
            touch.current = null
            if (annotate || !start || !t) return
            const dx = t.clientX - start.x
            if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(t.clientY - start.y)) return
            swipedAt.current = performance.now()
            if (dx < 0) next()
            else prev()
          }}
          onClick={() => {
            if (annotate || performance.now() - swipedAt.current < 500) return
            next()
          }}
        >
          <SlideStage deck={deck} name={name} slide={rslide} step={annotate ? END : step} onTotal={setTotal}>
            <AnnotationLayer
              deck={raw}
              slide={slide}
              marks={marks}
              draft={sheet?.kind === 'new' ? { target: sheet.target } : null}
              selectedId={editing?.id ?? null}
              interactive={annotate}
              showMarks={showMarks}
              onPoint={onPoint}
              onSelect={(id) => {
                const a = items.find((x) => x.id === id)
                if (a) setSheet({ kind: 'edit', id })
              }}
            />
          </SlideStage>
        </div>

        {failed && (
          <div className="view__alert" role="alert">
            <span>Anmerkungen nicht gespeichert{notes.issues[0] ? `: ${notes.issues[0].message}` : ''}</span>
            <button type="button" className="btn" onClick={() => notes.store.retry()}>
              Erneut versuchen
            </button>
          </div>
        )}

        <div className="view__dock">
          {sheet ? (
            <Composer
              key={sheet.kind === 'edit' ? sheet.id : 'new'}
              place={sheetPlace()}
              annotation={editing}
              swap={swap}
              onSave={save}
              onDelete={
                editing
                  ? () => {
                      notes.store.remove(editing.id)
                      setSheet(null)
                    }
                  : undefined
              }
              onReopen={
                editing
                  ? () => {
                      notes.store.update(editing.id, (a) => ({ ...a, status: 'open', doneAt: undefined }))
                      setSheet(null)
                    }
                  : undefined
              }
              onCancel={() => setSheet(null)}
            />
          ) : annotate ? (
            <div className="dock dock--notes">
              <p className="dock__hint">Tippe ein Element oder eine leere Stelle auf der Folie.</p>
              <div className="dock__buttons">
                <button type="button" className="btn btn--tall" onClick={() => note('slide')}>
                  <Icon name="page" size={16} /> Notiz zur Folie
                </button>
                <button type="button" className="btn btn--tall" onClick={() => note('deck')}>
                  <Icon name="comment" size={16} /> Notiz zum Deck
                </button>
                <button type="button" className="btn btn--tall btn--primary" onClick={() => setAnnotate(false)}>
                  Fertig
                </button>
              </div>
            </div>
          ) : (
            <div className="dock dock--steps">
              <button type="button" className="btn btn--tall btn--round" onClick={prev} disabled={index === 0 && step === 0} aria-label="Zurück">
                <Icon name="chevronLeft" size={18} />
              </button>
              <div className="dock__steps" aria-label={total > 0 ? `Schritt ${step + 1} von ${total + 1}` : 'Folie'}>
                {total > 0 ? (
                  <>
                    <span className="dots">
                      {dots.map((i) => (
                        <button key={i} type="button" className={`dot ${i === step ? 'is-on' : i < step ? 'is-past' : ''}`} onClick={() => setPos({ id: slide.id, step: i })} aria-label={`Schritt ${i + 1}`} />
                      ))}
                    </span>
                    <span className="muted">
                      Schritt {step + 1} von {total + 1}
                    </span>
                  </>
                ) : (
                  <span className="muted">Keine Klick-Schritte</span>
                )}
              </div>
              <button type="button" className="btn btn--tall btn--round" onClick={next} disabled={index === raw.slides.length - 1 && step >= total} aria-label="Weiter">
                <Icon name="chevronRight" size={18} />
              </button>
            </div>
          )}
        </div>
      </main>

      <nav className="view__strip" aria-label="Folien" ref={strip}>
        {deck.slides.map((s, i) => {
          const open = openBySlide.get(s.id) ?? 0
          return (
            <a
              key={s.id}
              className={`thumb ${i === index ? 'is-active' : ''} ${raw.slides[i]?.skip ? 'is-skipped' : ''}`}
              href={href({ page: 'deck', name, slideId: s.id })}
              aria-current={i === index}
              aria-label={`Folie ${i + 1}: ${slideTitle(raw.slides[i]!)}${open ? `, ${open} offen` : ''}`}
              onClick={(e) => {
                e.preventDefault()
                goTo(i)
              }}
            >
              <span className="thumb__img" style={{ aspectRatio: `${deck.format.width} / ${deck.format.height}` }}>
                <Stage format={deck.format}>
                  <SlideView slide={s} deckName={name} mode="thumb" width={deck.format.width} height={deck.format.height} />
                </Stage>
                {open > 0 && <b className="note-badge thumb__count">{open}</b>}
              </span>
              <span className="thumb__no">{i + 1}</span>
            </a>
          )
        })}
      </nav>

      {panel && (
        <NotesPanel
          deck={raw}
          items={items}
          numbers={numbers}
          state={notes}
          selectedId={editing?.id ?? null}
          onOpen={openNote}
          onRetry={() => notes.store.retry()}
          onClose={() => setPanel(false)}
        />
      )}
    </div>
  )
}
