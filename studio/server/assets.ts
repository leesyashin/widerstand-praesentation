import { existsSync } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { BRAND_DIR, DECKS_DIR } from './decks'

/** Medien eines Decks und des Brand-Kits auflisten (nur lesen – Dateien legt Claude im Dateisystem ab). */
export type AssetKind = 'image' | 'video' | 'lottie' | 'other'
export type AssetInfo = { path: string; size: number; kind: AssetKind }

export function assetKind(file: string): AssetKind {
  const ext = file.split('.').pop()?.toLowerCase() ?? ''
  if (['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'svg'].includes(ext)) return 'image'
  if (['mp4', 'webm', 'mov', 'm4v'].includes(ext)) return 'video'
  if (ext === 'json') return 'lottie'
  return 'other'
}

async function walk(dir: string, rel = ''): Promise<string[]> {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name.endsWith('.tmp')) continue
    const r = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.isDirectory()) out.push(...(await walk(path.join(dir, entry.name), r)))
    else out.push(r)
  }
  return out
}

export async function listAssets(deck: string): Promise<AssetInfo[]> {
  const dir = path.join(DECKS_DIR, deck, 'assets')
  const files = await walk(dir)
  const infos = await Promise.all(
    files.map(async (f) => ({ path: `assets/${f}`, size: (await stat(path.join(dir, f))).size, kind: assetKind(f) })),
  )
  return infos.sort((a, b) => a.path.localeCompare(b.path))
}

/** Dateien des Brand-Kits, die sich als Medien eignen (Logo, Platzhalter, Bilder). */
export async function listBrandAssets(): Promise<AssetInfo[]> {
  const files = (await walk(BRAND_DIR)).filter((f) => !f.startsWith('fonts/') && assetKind(f) === 'image')
  return Promise.all(files.map(async (f) => ({ path: `brand/${f}`, size: (await stat(path.join(BRAND_DIR, f))).size, kind: 'image' as const })))
}
