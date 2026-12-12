import { z } from 'zod'
import type { CustomProps } from '../../../src/engine/customTypes'

/**
 * Beispiel für eine Deck-eigene Komponente (decks/<deck>/components/): nur in diesem Deck sichtbar,
 * Vorrang vor einer globalen Komponente gleichen Namens in custom/.
 * Verwendung: { "type": "custom", "component": "PulsRing", "props": { "rings": 4 }, "frame": … }
 */
export const schema = z.strictObject({
  rings: z.number().int().min(1).max(8).optional(),
  color: z.string().optional(),
})

export const meta = { label: 'Puls-Ringe', description: 'Ringe, die von der Mitte nach außen pulsen' }

export default function PulsRing({ props, mode, width, height }: CustomProps<z.infer<typeof schema>>) {
  const rings = props.rings ?? 4
  const size = Math.min(width, height)
  const live = mode === 'view' || mode === 'present'
  return (
    <svg viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`} width="100%" height="100%" style={{ overflow: 'visible' }}>
      {Array.from({ length: rings }, (_, i) => (
        <circle key={i} r={(size / 2) * ((i + 1) / rings)} fill="none" stroke={props.color ?? 'var(--brand-accent, #e4ddcc)'} strokeWidth={3} opacity={0.35 + 0.65 * (1 - i / rings)}>
          {live && <animate attributeName="r" values={`${(size / 2) * ((i + 1) / rings) * 0.85};${(size / 2) * ((i + 1) / rings)};${(size / 2) * ((i + 1) / rings) * 0.85}`} dur="3s" begin={`${i * 0.4}s`} repeatCount="indefinite" />}
        </circle>
      ))}
    </svg>
  )
}
