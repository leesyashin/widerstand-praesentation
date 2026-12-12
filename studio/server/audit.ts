import type { Page } from 'playwright'
import { resolveSlide } from '../src/engine/masters'
import type { AuditCheck, Deck, Element } from '../src/schema/deck'
import { elementSnippet } from '../src/view/locate'
import { renderUrl } from './cli'

/**
 * Automatische Sichtprüfung einer Folie im Browser (Endzustand, wie `npm run shots`).
 * Gemessen wird im echten Layout; Schwellen stehen hier oben, damit sie nachvollziehbar sind.
 */

/** Schrift unter dieser Größe (logische Pixel) ist ein Fehler / ein Hinweis. 22 = kleinster Textstil („label“). */
export const MIN_FONT_ERROR = 18
export const MIN_FONT_HINT = 22
/** Kontrast (WCAG): unter 3:1 ist auch große Schrift kaum lesbar → Fehler; unter 4,5:1 bei kleiner Schrift → Hinweis. */
export const MIN_CONTRAST_ERROR = 3
export const MIN_CONTRAST_HINT = 4.5
/** Ab dieser Größe gilt Schrift als „groß“ (kein Kontrast-Hinweis zwischen 3 und 4,5). */
export const LARGE_TEXT = 32
/** Text darf so viele Pixel über den Rahmen hinaus (Unterlängen, Zeilenhöhe), ohne dass es zählt. */
const OVERFLOW_TOLERANCE = 6

export type Severity = 'error' | 'hint'
export type Finding = {
  slide: string
  index: number
  element?: string
  kind: AuditCheck | 'annotation'
  severity: Severity
  message: string
}

type Box = { l: number; t: number; r: number; b: number }
type Seen = {
  id: string
  visible: boolean
  opacity: number
  box: Box
  text?: { size: number; weight: number; color: string; opacity: number; rect: Box | null }
  broken?: string
  placeholder?: string
}

// Läuft im Browser (als String, damit der Node-Teil ohne Serialisierungs-Hilfen von tsx auskommt).
const COLLECT = `(() => [...document.querySelectorAll('.slide__content > .el')].map((el) => {
  const rect = (r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })
  const chain = (n) => { let o = 1; for (let e = n; e && e !== document.body; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o }
  const anim = el.querySelector(':scope > .el-anim')
  const cs = getComputedStyle(anim ?? el)
  const opacity = chain(el.querySelector('.el-text') ?? anim ?? el)
  const visible = cs.visibility !== 'hidden' && opacity > 0.02 && getComputedStyle(el).display !== 'none'
  const out = { id: el.dataset.elementId, visible, opacity, box: rect(el.getBoundingClientRect()) }
  const text = el.querySelector('.el-text')
  if (text && text.firstElementChild) {
    const range = document.createRange()
    range.selectNodeContents(text.firstElementChild)
    // Waagerecht die echte Ausdehnung der Buchstaben; senkrecht die Zeilenkästen (Zeilenhöhe × Zeilen) –
    // die Schrift-Rechtecke des Browsers ragen über die Zeilenhöhe hinaus (Ober-/Unterlängen) und würden zu streng messen.
    let box = null
    for (const r of range.getClientRects()) {
      if (r.width < 0.5 || r.height < 0.5) continue
      box = box ? { l: Math.min(box.l, r.left), t: box.t, r: Math.max(box.r, r.right), b: box.b } : { l: r.left, t: 0, r: r.right, b: 0 }
    }
    if (box) { const block = text.firstElementChild.getBoundingClientRect(); box.t = block.top; box.b = block.bottom }
    const t = getComputedStyle(text)
    out.text = { size: parseFloat(t.fontSize), weight: Number(t.fontWeight) || 400, color: t.color, opacity: chain(text), rect: box }
  }
  const img = el.querySelector('img')
  if (img && img.complete && img.naturalWidth === 0) out.broken = 'Bild lässt sich nicht laden: ' + (img.getAttribute('src') ?? '')
  const video = el.querySelector('video')
  if (video && video.error) out.broken = 'Video lässt sich nicht laden: ' + (video.getAttribute('src') ?? '')
  const ph = el.querySelector('.el-placeholder')
  if (ph) out.placeholder = ph.textContent
  return out
}))()`

/** Kontrast von Text gegen das tatsächlich gezeichnete Bild dahinter (Text ausgeblendet, Pixel unter dem Text). */
const CONTRAST = `(async ({ png, items }) => {
  const img = new Image()
  img.src = 'data:image/png;base64,' + png
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth; canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgba = (c) => { probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#000'; probe.fillStyle = c; probe.fillRect(0, 0, 1, 1); const d = probe.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return items.map((it) => {
    const [fr, fg, fb, fa0] = rgba(it.color)
    const fa = fa0 * it.opacity
    const x0 = Math.max(0, Math.floor(it.l)), y0 = Math.max(0, Math.floor(it.t))
    const x1 = Math.min(canvas.width, Math.ceil(it.r)), y1 = Math.min(canvas.height, Math.ceil(it.b))
    if (x1 - x0 < 2 || y1 - y0 < 2) return { id: it.id, ratio: null }
    const data = ctx.getImageData(x0, y0, x1 - x0, y1 - y0)
    const stepX = Math.max(1, Math.floor((x1 - x0) / 40)), stepY = Math.max(1, Math.floor((y1 - y0) / 12))
    const ratios = []
    for (let y = 0; y < y1 - y0; y += stepY) for (let x = 0; x < x1 - x0; x += stepX) {
      const i = (y * (x1 - x0) + x) * 4
      const br = data.data[i], bg = data.data[i + 1], bb = data.data[i + 2]
      const L1 = lum(fr * fa + br * (1 - fa), fg * fa + bg * (1 - fa), fb * fa + bb * (1 - fa))
      const L2 = lum(br, bg, bb)
      ratios.push((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05))
    }
    ratios.sort((a, b) => a - b)
    return { id: it.id, ratio: ratios[Math.floor(ratios.length * 0.2)] }
  })
})`

const HIDE_TEXT = `(() => { const s = document.createElement('style'); s.id = 'audit-hide-text'; s.textContent = '.el-text, .el-text * { visibility: hidden !important }'; document.head.appendChild(s) })()`
const SHOW_TEXT = `document.getElementById('audit-hide-text')?.remove()`

const px = (n: number) => `${Math.round(n)} px`
const area = (b: Box) => Math.max(0, b.r - b.l) * Math.max(0, b.b - b.t)

function intersect(a: Box, b: Box): Box | null {
  const r = { l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) }
  return r.r > r.l && r.b > r.t ? r : null
}

const label = (el: Element) => {
  const s = elementSnippet(el, 30)
  return el.type === 'text' && s ? `„${s}“` : el.type
}

/** Prüft eine Folie. `page` muss Größe = Folienformat haben (Zoom 1). */
export async function auditSlide(page: Page, base: string, name: string, deck: Deck, slideIndex: number): Promise<Finding[]> {
  const raw = deck.slides[slideIndex]!
  const slide = resolveSlide(deck, raw)
  const { width, height } = deck.format
  const findings: Finding[] = []
  const add = (el: Element, kind: AuditCheck, severity: Severity, message: string) => {
    if (el.auditIgnore?.includes(kind)) return
    findings.push({ slide: raw.id, index: slideIndex + 1, element: el.id, kind, severity, message: `${label(el)}: ${message}` })
  }

  await page.goto(renderUrl(base, name, raw.id))
  await page.waitForSelector('body[data-ready="1"]', { timeout: 20000 })
  const seen = new Map(((await page.evaluate(COLLECT)) as Seen[]).map((s) => [s.id, s]))

  const texts: { el: Extract<Element, { type: 'text' }>; s: Seen; rect: Box }[] = []
  for (const el of slide.elements) {
    const s = seen.get(el.id)
    if (!s || el.hidden) continue
    if (s.broken) add(el, 'missing-file', 'error', s.broken)
    if (s.placeholder) add(el, 'missing-file', 'error', `Platzhalter statt Inhalt (${s.placeholder.replace(/\s+/g, ' ').trim()})`)
    // Mit Ausblendung (build.out) ist das Element am Ende der Folie weg – Textteile fliegen dabei einzeln davon.
    if (!s.visible || el.build?.out) continue
    const rotated = Boolean(el.frame.rotation) || Boolean(el.tilt && (el.tilt.x || el.tilt.y))

    // Lage auf der Folie: Text zählt mit seiner tatsächlichen Ausdehnung, alles andere mit seinem Rahmen.
    const isText = el.type === 'text' && s.text?.rect
    const b: Box = isText ? s.text!.rect! : s.box
    const out = { left: -b.l, top: -b.t, right: b.r - width, bottom: b.b - height }
    const worst = Math.max(out.left, out.top, out.right, out.bottom)
    const entirely = b.r <= 0 || b.l >= width || b.b <= 0 || b.t >= height
    if (entirely) add(el, 'outside', 'error', 'liegt komplett außerhalb der Folie')
    else if (worst > 2) {
      const side = (['left', 'top', 'right', 'bottom'] as const).filter((k) => out[k] > 2).map((k) => `${{ left: 'links', top: 'oben', right: 'rechts', bottom: 'unten' }[k]} ${px(out[k])}`)
      const partial = `ragt ${side.join(', ')} über die Folie hinaus`
      add(el, 'outside', el.type === 'text' ? 'error' : 'hint', partial)
    }

    if (el.type !== 'text' || !s.text?.rect) continue
    const f = el.frame
    const t = s.text.rect
    if (!rotated) {
      // Text läuft über seinen Rahmen: gemessen wird die echte Textausdehnung gegen den Rahmen.
      const over = { oben: f.y - t.t, unten: t.b - (f.y + f.h), links: f.x - t.l, rechts: t.r - (f.x + f.w) }
      const parts = (Object.entries(over) as [string, number][]).filter(([, v]) => v > OVERFLOW_TOLERANCE)
      if (parts.length) {
        add(el, 'overflow', 'error', `Text läuft über den Rahmen: ${parts.map(([k, v]) => `${k} ${px(v)}`).join(', ')} (Rahmen ${px(f.w)}×${px(f.h)}, Text ${px(t.r - t.l)}×${px(t.b - t.t)})`)
      }
      texts.push({ el, s, rect: t })
    }
    const size = s.text.size
    if (size < MIN_FONT_ERROR) add(el, 'small-text', 'error', `Schrift ${n1(size)} px (Mindestgröße ${MIN_FONT_ERROR} px)`)
    else if (size < MIN_FONT_HINT) add(el, 'small-text', 'hint', `Schrift ${n1(size)} px (kleiner als der kleinste Textstil, ${MIN_FONT_HINT} px)`)
  }

  // Textelemente, die sich überlappen (echte Textausdehnung, nicht die Rahmen).
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i]!
      const c = texts[j]!
      const x = intersect(a.rect, c.rect)
      if (!x) continue
      const w = x.r - x.l
      const h = x.b - x.t
      if (w < 6 || h < 6) continue
      const share = area(x) / Math.min(area(a.rect), area(c.rect))
      if (share < 0.1) continue
      const msg = (other: Element) => `überlappt mit ${label(other)} (${other.id}): ${px(w)}×${px(h)}, ${Math.round(share * 100)} % des kleineren Textes`
      // Stummschalten an einem der beiden Elemente reicht; gemeldet wird einmal.
      if (!a.el.auditIgnore?.includes('overlap') && !c.el.auditIgnore?.includes('overlap')) add(a.el, 'overlap', 'error', msg(c.el))
    }
  }

  // Kontrast: Hintergrund ohne Text zeichnen lassen und die Pixel unter jedem Text auswerten.
  const measurable = texts.filter((t) => t.s.visible && t.s.text)
  if (measurable.length) {
    await page.evaluate(HIDE_TEXT)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const png = (await page.screenshot({ type: 'png' })).toString('base64')
    await page.evaluate(SHOW_TEXT)
    const items = measurable.map((t) => ({ id: t.el.id, ...t.rect, color: t.s.text!.color, opacity: t.s.text!.opacity }))
    const results = (await page.evaluate(`(${CONTRAST})(${JSON.stringify({ png, items })})`)) as { id: string; ratio: number | null }[]
    for (const r of results) {
      const t = measurable.find((m) => m.el.id === r.id)
      if (!t || r.ratio === null) continue
      const size = t.s.text!.size
      const text = `Kontrast ${r.ratio.toFixed(1)}:1 gegen den Hintergrund (Schrift ${n1(size)} px)`
      if (r.ratio < MIN_CONTRAST_ERROR) add(t.el, 'contrast', 'error', `${text}, Minimum ${MIN_CONTRAST_ERROR}:1`)
      else if (r.ratio < MIN_CONTRAST_HINT && size < LARGE_TEXT) add(t.el, 'contrast', 'hint', `${text}, empfohlen ${MIN_CONTRAST_HINT}:1`)
    }
  }
  return findings
}

const n1 = (v: number) => String(Math.round(v * 10) / 10)
