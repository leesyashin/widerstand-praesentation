import { findMaster, isMasterElement, MASTER_PREFIX, resolveSlide } from '../engine/masters'
import type { Annotation } from '../schema/annotations'
import type { Deck, Element, Slide } from '../schema/deck'

/**
 * Orte auf einer Folie – gemeinsam für die Ansicht (Antippen) und `npm run notes` (Beschreibung für Claude).
 * Reine Funktionen ohne Browser-Abhängigkeit. Master-Elemente heißen in der aufgelösten Folie `master--<id>`.
 */

export const TYPE_LABEL: Record<Element['type'], string> = {
  text: 'Text',
  image: 'Bild',
  video: 'Video',
  shape: 'Form',
  icon: 'Icon',
  path: 'Pfad',
  particles: 'Partikel',
  generative: 'Muster',
  chart: 'Diagramm',
  lottie: 'Animation',
  custom: 'Baustein',
  html: 'HTML-Seite',
}

/** Textanfang eines Elements (Text) oder ein kurzer Hinweis (Datei, Komponente). */
export function elementSnippet(el: Element, max = 60): string {
  let raw: string
  switch (el.type) {
    case 'text':
      raw = el.content
      break
    case 'image':
    case 'video':
    case 'lottie':
    case 'html':
      raw = el.src
      break
    case 'icon':
      raw = el.icon
      break
    case 'custom':
      raw = el.component
      break
    case 'chart':
      raw = el.data.map((d) => d.label).join(', ')
      break
    case 'path':
      raw = el.text?.content ?? ''
      break
    default:
      raw = ''
  }
  const text = raw.replace(/\*+/g, '').replace(/\s*\n\s*/g, ' ').trim()
  return text.length > max ? text.slice(0, max - 1) + '…' : text
}

/** Kurzer Name fürs Menschenauge: Anzeigename, sonst Textanfang, sonst Typ. */
export function elementLabel(el: Element): string {
  const snippet = elementSnippet(el, 32)
  if (el.type === 'text' && snippet) return `„${snippet}“`
  return el.name ?? (snippet ? `${TYPE_LABEL[el.type]} ${snippet}` : `${TYPE_LABEL[el.type]} (${plainElementId(el.id)})`)
}

/** Folientitel für Listen: erster größerer Text, sonst irgendein Text, sonst die ID. */
export function slideTitle(slide: Slide): string {
  const texts = slide.elements.filter((e) => e.type === 'text' && !e.hidden)
  const big = texts.find((e) => e.type === 'text' && (e.style === 'display' || e.style === 'title' || e.style === 'heading'))
  const el = big ?? texts[0]
  if (el?.type !== 'text') return slide.id
  return el.content.replace(/\*+/g, '').split('\n')[0]!.trim().slice(0, 56) || slide.id
}

/** Alle Elemente einer Folie, Master-Elemente (mit `master--`-Präfix) zuerst. */
export function resolvedElements(deck: Deck, slide: Slide): Element[] {
  return resolveSlide(deck, slide).elements
}

export function findElement(deck: Deck, slide: Slide, id: string): Element | undefined {
  return resolvedElements(deck, slide).find((e) => e.id === id)
}

/** Ist das Element ein Master-Element? Dann Name des Masters (für Beschreibungen). */
export function masterOf(deck: Deck, slide: Slide, id: string): string | undefined {
  return isMasterElement(id) ? findMaster(deck, slide.master)?.name ?? slide.master : undefined
}

function plainElementId(id: string): string {
  return id.startsWith(MASTER_PREFIX) ? id.slice(MASTER_PREFIX.length) : id
}

/** Liegt der Punkt (logische Pixel) im – ggf. gedrehten – Rahmen des Elements? */
export function containsPoint(el: Element, x: number, y: number): boolean {
  const { x: fx, y: fy, w, h, rotation } = el.frame
  let px = x
  let py = y
  if (rotation) {
    const cx = fx + w / 2
    const cy = fy + h / 2
    const a = (-rotation * Math.PI) / 180
    const dx = x - cx
    const dy = y - cy
    px = cx + dx * Math.cos(a) - dy * Math.sin(a)
    py = cy + dx * Math.sin(a) + dy * Math.cos(a)
  }
  return px >= fx && px <= fx + w && py >= fy && py <= fy + h
}

/**
 * Oberstes Element an einem Punkt. Sichtbare Elemente zählen, formatfüllende Flächen (Hintergrundbilder, Verläufe,
 * Partikel über die ganze Folie) nicht – ein Tipp daneben soll ein Pin werden, kein „ganzes Hintergrundbild“.
 */
export function hitElement(deck: Deck, slide: Slide, x: number, y: number): Element | undefined {
  const { width, height } = deck.format
  const list = resolvedElements(deck, slide)
  for (let i = list.length - 1; i >= 0; i--) {
    const el = list[i]!
    if (el.hidden || el.type === 'particles' || el.type === 'generative') continue
    const area = (el.frame.w * el.frame.h) / (width * height)
    if (area >= 0.85) continue
    if (containsPoint(el, x, y)) return el
  }
  return undefined
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 2026-12-12T10:15:00.000Z → „12.12.2026, 11:15“ (Ortszeit). */
export function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Ort einer Anmerkung in Worten, z. B. „Folie 3 · Pin“ – für Panel und Werkzeug. */
export function placeLabel(deck: Deck, a: Annotation): string {
  if (a.target.type === 'deck') return 'Ganzes Deck'
  const index = deck.slides.findIndex((s) => s.id === a.slide)
  const slide = index >= 0 ? deck.slides[index] : undefined
  const where = slide ? `Folie ${index + 1}` : `Folie „${a.slide}“ (fehlt)`
  if (a.target.type === 'slide') return `${where} · ganze Folie`
  if (a.target.type === 'pin') return `${where} · Pin`
  const el = slide ? findElement(deck, slide, a.target.element) : undefined
  return `${where} · ${el ? elementLabel(el) : `Element „${a.target.element}“ (fehlt)`}`
}
