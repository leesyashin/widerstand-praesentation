import type { Browser } from 'playwright'

/** Ein Bild für Kontaktbogen/Filmstreifen: Bilddaten, Nummer in der Ecke, Beschriftung darunter. */
export type Tile = { image: Buffer; mime: 'image/png' | 'image/jpeg'; badge?: string; caption?: string }

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/**
 * Setzt Bilder zu einem Raster zusammen (eigene Seite im Browser, Ausgabe PNG).
 * `width` = Breite des ganzen Bildes in Pixeln – Bilder werden passend herunterskaliert.
 */
export async function composeSheet(
  browser: Browser,
  tiles: Tile[],
  options: { cols: number; width: number; aspect: number; title?: string },
): Promise<Buffer> {
  const { cols, width, aspect } = options
  const gap = 14
  const cellW = Math.floor((width - gap * (cols + 1)) / cols)
  const cellH = Math.round(cellW / aspect)
  const html = `<!doctype html><meta charset="utf-8"><style>
    html,body{margin:0;background:#1c1c1e;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#e8e8ea}
    .grid{display:grid;grid-template-columns:repeat(${cols},${cellW}px);gap:${gap}px;padding:${gap}px;width:${width - gap * 2}px}
    .cell{position:relative}
    .img{position:relative;width:${cellW}px;height:${cellH}px;background:#000;outline:1px solid #3a3a3c}
    .img img{display:block;width:100%;height:100%}
    .badge{position:absolute;left:6px;top:6px;min-width:26px;height:26px;padding:0 7px;box-sizing:border-box;border-radius:13px;background:#0a84ff;color:#fff;font:700 14px/26px system-ui;text-align:center}
    .cap{margin-top:5px;font-size:13px;line-height:16px;color:#aeaeb2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .title{padding:12px ${gap}px 0;font-size:16px;font-weight:600}
  </style>${options.title ? `<div class="title">${esc(options.title)}</div>` : ''}<div class="grid">${tiles
    .map(
      (t) =>
        `<div class="cell"><div class="img"><img src="data:${t.mime};base64,${t.image.toString('base64')}">${t.badge ? `<span class="badge">${esc(t.badge)}</span>` : ''}</div>${t.caption ? `<div class="cap">${esc(t.caption)}</div>` : ''}</div>`,
    )
    .join('')}</div>`
  const page = await browser.newPage({ viewport: { width, height: 400 } })
  try {
    await page.setContent(html, { waitUntil: 'load' })
    await page.evaluate(() => Promise.all(Array.from(document.images).map((i) => i.decode().catch(() => {}))))
    return await page.screenshot({ fullPage: true, type: 'png' })
  } finally {
    await page.close()
  }
}
