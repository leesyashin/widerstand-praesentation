# Studio erweitern

Studio ist so gebaut, dass neue Gestaltung fast immer **Daten** ist (JSON in `templates/`) und nur selten Code.
Diese Seite beschreibt alle Erweiterungspunkte – vom einfachsten zum aufwendigsten. Erweitert wird in Dateien und Code
(Claude Code), nicht in der App – die App zeigt nur an. Nach jeder Änderung: `npm run validate` (prüft Brand-Kit, Themes,
Layouts, Bausteine, Vorlagen und Decks) und vor dem Commit `npm run check` (enthält `audit`, auch für alle Deck-Vorlagen).

| Was | Wo | Format | Code nötig? |
|---|---|---|---|
| Theme | `templates/themes/<name>.json` | `src/schema/theme.ts` | nein |
| Palette | `templates/palettes.json` (Liste) | `src/schema/palette.ts` | nein |
| Folien-Layout | `templates/layouts/<name>.json` | `src/schema/layout.ts` | nein |
| Animierter Baustein | `templates/blocks/<name>.json` | `src/schema/block.ts` | nein |
| Deck-Vorlage | `templates/decks/<name>.json` | `src/schema/deck.ts` | nein |
| Eigene Komponente (global) | `custom/<Name>.tsx` | React + Zod | ja, klein |
| Deck-Komponente (nur ein Deck) | `decks/<deck>/components/<Name>.tsx` | React + Zod | ja, klein |
| Freie HTML-Folie | `decks/<deck>/assets/<datei>.html` + Element `html` | eigenständiges HTML | nein |
| Neuer Elementtyp, Build, Übergang, Effekt | `src/schema/`, `src/engine/` | – | ja |

Alle Vorlagen-Dateien beginnen mit `"$schema"` (Pfad zum JSON-Schema in `src/schema/`), dann prüft der Editor (VS Code o. Ä.) schon
beim Tippen. `name` muss dem Dateinamen entsprechen (kebab-case). Vorlagen dürfen nur Dateien aus dem Brand-Kit
nutzen (`brand/…`), weil sie in neue Decks kopiert werden.

## Theme

Ein Theme legt fest, **wie** das Brand-Kit eingesetzt wird: Typo-Skala, Hintergründe und Effekte je Fläche und
optional eine eigene Palette.

```json
{
  "$schema": "../../src/schema/theme.schema.json",
  "name": "papier",
  "label": "Papier",
  "description": "Hell und luftig …",
  "colors": { "background": "#f4f2ed", "text": "#141414" },
  "textStyles": { "title": { "size": 96, "weight": 600 } },
  "backgrounds": { "title": { … }, "content": { … }, "light": { … } },
  "effects": { "title": [{ "type": "grain", "amount": 0.06 }] }
}
```

- **Flächen** (`surface`): `title` (Titel, Kapitel), `content` (Inhalt), `light` (Kontrastfolie, z. B. Abschluss).
  Layouts und Bausteine sagen, welche Fläche sie sind; Hintergrund und Effekte kommen dann vom Theme.
- **`colors`** stellt Brand-Tokens für Decks mit diesem Theme um (nur Tokens, die es in `brand/brand.json` gibt).
  So funktionieren alle Layouts auch hell: Sie nutzen Rollen (`brand.background`, `brand.text`, `brand.surface` …),
  das Theme bestimmt die Werte. `light`/`ink` sind die Kontrastfläche und ihre Schrift – in hellen Themes also dunkel.
- `textStyles` überschreibt einzelne Werte der Standard-Skala (`src/engine/brand.ts`). Ein Deck kann sie mit
  `textStyles` noch einmal überschreiben.
- Das Theme eines Decks steht in `deck.theme` (`npm run new -- <name> --theme <theme>`). Es gibt keinen Theme-Wechsel per Knopf mehr:
  Folien, die ihren `background`/`effects` aus einem Layout kopiert haben, ändern sich beim Umstellen von `deck.theme` nicht von
  selbst – beim Wechsel Hintergrund und Effekte der Folien selbst anpassen.
- Ein Theme ist eine Vorlage unter mehreren: Ein Deck darf sich per `deck.colors` und `textStyles` völlig frei gestalten (`STYLE.md`).

## Palette

Paletten sind fertige Farbsätze, die ein Deck unabhängig vom Theme übernehmen kann. Claude kopiert die Werte in `deck.colors`
des Decks – sie überschreiben Brand-Kit und Theme-Farben.

- **Regel:** Neue Paletten nie direkt aufnehmen. Erst Vorschläge als echte Folien rendern (Beispiel-Deck je Palette mit
  `colors`, Titel mit Licht-Verlauf, Inhalt, Chart) und Vincent zeigen – in `templates/palettes.json` kommen nur die,
  die er auswählt.
- Jede Palette braucht **alle** Tokens aus `brand/brand.json` (`npm run validate` prüft das), dazu `name`, `label`,
  `tone` (`dark`/`light`) und eine kurze `description`.
- `accent2` ist die zweite Farbe des Licht-Verlaufs, `light`/`ink` die Kontrastfläche und ihre Schrift (in hellen
  Paletten also dunkel).

## Folien-Layout

Startpunkt für neue Folien (Claude setzt `"layout": "<name>"` und übernimmt Elemente und Koordinaten). Elemente wie im Deck, Koordinaten für `width`×`height`
(meist 1920×1080, für andere Formate wird skaliert).

- Farben als Tokens, Texte über `style` – dann passt das Layout zu jedem Theme.
- Logos als Icon: `"type": "icon", "icon": "brand/logo-mono.svg", "color": "brand.text"` (sichtbar auf hell und dunkel).
- Gleiche Element-IDs für gleiche Rollen (`headline` mit `"match": "headline"`, `kicker`, `text`) – so fließen
  Folien per Magic Move ineinander und Vorlagen lassen sich per ID befüllen.
- Builds nach `STYLE.md` gleich mitliefern.

## Animierter Baustein

Eine fertige Bewegung, die Claude in ein Deck übernimmt (Elemente kopieren, IDs eindeutig halten).

```json
{
  "$schema": "../../src/schema/block.schema.json",
  "name": "kapitel-trenner",
  "label": "Kapitel-Trenner",
  "description": "…",
  "kind": "slide",
  "surface": "title",
  "width": 1920, "height": 1080,
  "transition": { "type": "lightLeak", "duration": 1400 },
  "elements": [ … ]
}
```

- `kind: "slide"` → neue Folie hinter der aktuellen; `background`/`effects` des Bausteins oder die der `surface`.
- `kind: "elements"` → die Elemente kommen als Gruppe auf die aktuelle Folie (IDs werden eindeutig gemacht,
  doppelte `match`-Werte fallen weg). Auf Master-Folien ohne Builds.
- Die Bewegung steckt in den `build`s: erstes Element meist `afterPrevious` (läuft automatisch) oder `click`,
  der Rest `withPrevious`/`afterPrevious` mit kleinen `delay`s (Stagger 60–90 ms).
- IDs mit dem Baustein-Namen beginnen lassen (`kapitel-titel`), dann kollidieren sie selten.

## Deck-Vorlage

Ein komplettes, gültiges Deck mit `description`. `npm run new -- <name> --template <vorlage>` kopiert es und setzt den neuen
Titel. Am besten aus Layouts zusammensetzen (`"layout"` an jeder Folie lassen) und prüfen: Deck daraus anlegen, dann
`npm run audit -- <deck>` und `npm run shots -- <deck> --sheet`. `npm run audit` ohne Deck prüft auch alle Vorlagen.

## Freie Folien: html, Deck-Komponente oder Schema

Zuerst fragen, ob das Schema es kann – das ist immer der beste Weg (läuft überall, Export, Audit). Sonst:

- **`html`-Element** für eine fertige, eigenständige HTML-Seite (alte Präsentation, Spielerei, Embed): Datei nach
  `decks/<deck>/assets/`, Element `{ "type": "html", "src": "assets/x.html", "interactive": true, "frame": … }`. Die Datei muss in sich
  geschlossen sein (keine relativen Unterressourcen). Wirkt gehostet sofort. Weiter per Bedienleiste, Tastatur oder
  `parent.postMessage({ studio: 'next' }, '*')`. Der Audit sieht nicht in den Rahmen.
- **Komponente** für etwas, das zur Engine gehört (Zugriff auf Größe, `mode`, Zeit): global in `custom/`, wenn mehrere Decks sie
  brauchen, sonst im Deck unter `decks/<deck>/components/`. Gehostet sichtbar erst nach dem nächsten Vercel-Build.

## Eigene Komponente

```tsx
// custom/FilmStrip.tsx
import { z } from 'zod'
import type { CustomProps } from '../src/engine/customTypes'

export const schema = z.strictObject({ images: z.array(z.string()), speed: z.number().default(0.4) })
export const meta = { label: 'Filmstreifen' }

export default function FilmStrip({ props, width, height, mode, assetUrl }: CustomProps<z.infer<typeof schema>>) {
  …
}
```

Im Deck: `{ "type": "custom", "component": "FilmStrip", "props": { … }, "frame": { … } }`. `props` werden mit
`schema` geprüft (Fehler erscheinen als Platzhalter auf der Folie, `audit` meldet sie als `missing-file`). Liegt dieselbe
Datei unter `decks/<deck>/components/`, gilt sie nur in diesem Deck und hat Vorrang vor einer globalen gleichen Namens.
`mode` ist `view` | `thumb` | `present` | `render` – in `thumb`/`render` nichts Teures oder Endloses starten.
Bewährt sich eine Komponente, wird sie ein fester Elementtyp (nächster Abschnitt).

## Engine: neuer Elementtyp, Build, Übergang oder Effekt

| Erweiterung | Schritte |
|---|---|
| Elementtyp | Zod-Schema in `src/schema/deck.ts` (in `Element` aufnehmen) → Darstellung in `ElementBody` (`src/engine/SlideView.tsx`); `elementSnippet`/`TYPE_LABEL` in `src/view/locate.ts` ergänzen (Text für `inspect`/`notes`); ggf. `server/pptx.ts` |
| Build-Preset | `BuildPreset` in `deck.ts` → `PRESET_DURATION`, `hiddenVars`/`addIn` in `src/engine/timeline.ts` |
| Übergang | `TransitionType` in `deck.ts` → Umsetzung in `src/engine/transitions.ts` (Overlays/Masken statt Screenshots) |
| Effekt | `Effect` in `deck.ts` → `EffectView` in `SlideView.tsx` (WebGL-Shader in `src/engine/gl/shaders.ts`) |
| Audit-Prüfung | `AuditCheck` in `deck.ts` (damit `auditIgnore` sie kennt) → Messung in `server/audit.ts` (Schwellen stehen oben in der Datei) |

Danach `npm run schema` (JSON-Schemas neu erzeugen), `npm run check`, ein Beispiel in `decks/willkommen` oder `decks/motion-demo` und
`npm run shots -- <deck> --sheet`. Schema-Änderungen rückwärtskompatibel halten (neue Felder optional); `version` nur bei Brüchen
erhöhen. Die Regeln für Claude (`CLAUDE.md`) und den Skill `/deck` (`../.claude/skills/deck/SKILL.md`) ergänzen.
