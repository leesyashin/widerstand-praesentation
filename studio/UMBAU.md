# Studio 2 – Umbau zur Claude-Engine

Stand: Dezember 2026 – **Etappen 1–3 sind umgesetzt** (Abweichungen und Offenes ganz unten). Dieser Plan ersetzt die Editor-Ausrichtung aus `PLAN.md` (Phase 2 und alle Editor-Teile
späterer Phasen). Engine, Animationen, Vorlagen, Präsentieren und Export bleiben.

## Ziel

Studio ist keine Bearbeitungs-App mehr. Es ist Vincents Sammlung aller Präsentationen und die Werkstatt, in der
Claude sie baut, ansieht und testet. PowerPoint, Keynote und Artefakte werden damit überflüssig.

- **Claude** baut und ändert Decks über Dateien und Kommandozeilen-Werkzeuge.
- **Vincent** sieht an, präsentiert und macht Anmerkungen – sonst nichts. Kein Verschieben, kein Text-Bearbeiten.

## Entscheidungen (Vincents Antworten)

| Frage | Antwort |
|---|---|
| Arten | Schule/Uni, Kunden & Pitches, alte HTML-Präsentationen |
| Geräte | iPad und Handy → die gehostete Version (Vercel, Speicher über GitHub) ist Vincents Hauptweg |
| AIs | nur Claude (Claude Code) |
| Gestaltung | pro Deck frei; das Brand-Kit ist eine Vorlage unter mehreren |
| Anmerkungen | Pin mit Text, Element antippen, Notiz zur Folie / zum Deck (kein Freihand) |
| Ablauf | Anmerkungen liegen im Repo beim Deck; Claude arbeitet sie auf Zuruf ab und hakt sie ab |
| Format | Hybrid: geordnetes `deck.json` + freie Code-/HTML-Folien |
| Ausgaben | Web-Link, PDF, PowerPoint |
| Bühne | Referentenansicht, Handy-Fernbedienung, Probe-Modus bleiben |
| Altes | umbauen; Editor wird gelöscht (bleibt im Git-Verlauf) |

## Speicherung

Ein Deck bleibt ein Ordner `decks/<name>/`:

```
decks/<name>/
  deck.json           Folien (Zod-Schema, wie bisher) + neu: meta
  annotations.json    Vincents Anmerkungen + Claudes Antworten (neu)
  rehearsal.json      Probe-Zeiten (wie bisher)
  assets/             Medien, freie HTML-Folien (assets/*.html)
  components/*.tsx    freie Code-Bausteine nur für dieses Deck (neu)
```

- `deck.meta`: `{ category?: 'schule' | 'kunde' | 'portfolio' | 'archiv' | 'demo', tags?: string[], date?: 'YYYY-MM-DD',
  description?: string }` – für die Sammlung (Gruppieren, Suchen).
- `annotations.json`: `{ version: 1, items: Annotation[] }`. Annotation:
  `{ id, slide?: <Folien-ID>, target: { type: 'pin', x, y } | { type: 'element', element: <Element-ID> } |
  { type: 'slide' } | { type: 'deck' }, text, createdAt, status: 'open' | 'done', reply?, doneAt? }`.
  Pin-Koordinaten in logischen Pixeln der Folie. `reply` = Claudes kurze Antwort, was geändert wurde.
- Freie Folien, zwei Wege:
  1. Element `html`: `{ type: 'html', src: 'assets/x.html', interactive?: boolean }` – eine eigenständige HTML-Datei
     im Rahmen (iframe, sandbox). Funktioniert gehostet sofort, ohne neuen Build. Auch der Weg für **alte
     Präsentationen**: ein Deck mit einer Folie und einem formatfüllenden `html`-Element (`interactive: true`).
  2. `custom`-Element mit Komponenten aus `decks/<name>/components/*.tsx` (zusätzlich zu globalen in `custom/`).
     Volle Kraft von React/GSAP/Engine; gehostet erst nach dem nächsten Vercel-Build sichtbar.

## Etappen

### Etappe 1 – Ansicht + Anmerkungen statt Editor ✅ erledigt
- `src/editor/` und alle Bearbeitungswege in der App löschen (Inspector, Canvas, Ebenen, Zeitleiste, Mini-Toolbar,
  Medien-/Schriften-Dialoge, „Neues Deck“-Dialog, Speichern von Decks/Brand aus der App, zugehörige Server- und
  Cloud-Wege). Was Ansicht/Präsentation braucht (z. B. Folienübersicht), wandert nach `src/view/`.
- Neue Deck-Ansicht (`#/deck/<name>`): Folie groß, Folienleiste, Builds durchklicken, „Präsentieren“,
  „Referentenansicht“, „Proben“. Für iPad und Handy zuerst gebaut (Touch, Hoch- und Querformat).
- Anmerkungsmodus: Element antippen → hervorheben → Kommentar; leere Stelle antippen → Pin; Knopf für Notiz zur
  Folie und zum Deck. Liste „Offen / Erledigt“ mit Claudes Antworten; Vincent kann löschen und wieder öffnen.
  Zähler offener Anmerkungen in Folienleiste und Sammlung.
- Speichern: lokal `GET/PUT /api/decks/<name>/annotations`, gehostet über die GitHub-Contents-API
  (`api/studio.ts` → `allowed()` prüfen). Konflikte: vor dem Schreiben neu laden und zusammenführen (nach `id`).
- Sammlung (Startseite): Decks nach `meta.category` gruppiert, Suche über Titel/Tags, offene Anmerkungen sichtbar.
- Werkzeug `npm run notes -- <deck>`: offene Anmerkungen mit Kontext (Folie, Element, Text des Elements, Pin-Lage);
  `--done <id> "<Antwort>"` hakt ab; `--all` zeigt auch erledigte. `npm run notes` ohne Deck: Übersicht aller Decks.

### Etappe 2 – Format und Claude-Werkzeuge ✅ erledigt
- Schema: `deck.meta`, Element `html`, Deck-eigene Komponenten (`components/`), rückwärtskompatibel.
- Alte Präsentation aufnehmen: `decks/widerstand/` mit Kopie der Root-`index.html` als `assets/index.html`
  (Root-Datei bleibt unverändert), `meta.category: 'archiv'`.
- `npm run new -- <name> [--template <vorlage>] [--title "…"] [--category …]`: Deck anlegen.
- `npm run inspect -- <deck>`: Text-Gliederung (Folien, Elemente mit Rahmen und Textanfang, Klick-Schritte,
  Übergänge) – schneller Überblick ohne die ganze JSON zu lesen.
- `npm run shots`: zusätzlich `--slide <id>`, `--sheet` (Kontaktbogen: alle Folien in einem Bild), `--frames <n>`
  (Filmstreifen einer Animation: n Bilder über die Zeit eines Schritts), `--notes` (Anmerkungen eingezeichnet).
- `npm run audit -- <deck>`: automatische Sichtprüfung im Browser – Text läuft über den Rahmen, Element außerhalb
  der Folie, Texte überlappen, zu kleine Schrift, zu geringer Kontrast, fehlende Dateien. Teil von `check`.
- `npm run pdf -- <deck>`: PDF (eine Seite pro Folie, Endzustand; `--steps` eine Seite pro Klick).

### Etappe 3 – Regeln und Skills ✅ erledigt
- `CLAUDE.md`, `EXTENDING.md`, `README.md`, `STYLE.md` auf die neue Arbeitsweise umschreiben (Editor-Teile raus,
  Werkzeuge und Ablauf rein; Brand-Kit = eine Vorlage unter mehreren). `PLAN.md`: Verweis auf diesen Umbau.
- Skill `/deck` anpassen; Ablauf „Anmerkungen abarbeiten“ aufnehmen (notes lesen → ändern → prüfen → abhaken).

## Nicht Teil des Umbaus
- Vercel-Einrichtung (Token, Passwort, Deploy) – das muss Vincent einmal selbst tun, siehe `PLAN.md`.
- Phase 8d (3D) und 8e (Bühne) – danach.

## Abweichungen vom Plan (umgesetzt)

- `npm run new` hat zusätzlich `--theme <theme>` (Theme der leeren Titelfolie; bei `--template` gilt das Theme der Vorlage) und setzt `meta.date`.
- Elemente haben `auditIgnore: [...]` für bewusste Ausnahmen vom Audit (`overflow`, `outside`, `overlap`, `small-text`, `contrast`, `missing-file`).
- `audit` ist Teil von `npm run check` und prüft ohne Deck auch alle Deck-Vorlagen; Anmerkungen auf entfernte Folien/Elemente melden sie als Hinweis.
- `shots --sheet` teilt ab 13 Folien in mehrere Bilder (`_sheet-<n>.png`); `--notes` lässt sich mit `--sheet` kombinieren.
- `inspect` hat `--slide <id>` (Folie ausführlich); `notes` zusätzlich `--json`.
- Die gehostete App schreibt nur `annotations.json` und `rehearsal.json` (`allowed()` in `api/studio.ts`); Anmerkungen werden beim Speichern nach `id` zusammengeführt.
- Lieferung: `PLAN.md` trägt oben den Verweis auf diesen Umbau; `CLAUDE.md`, `EXTENDING.md`, `README.md`, `STYLE.md` und der Skill `/deck` sind auf die neue Arbeitsweise umgeschrieben.

## Offen

- Der Cloud-Schreibweg (Anmerkungen über GitHub) und `html`-Folien über den Service Worker sind nicht gegen echtes Vercel/GitHub getestet.
- Echte iOS-Geräte (iPad, iPhone) sind ungetestet.
- Referentenansicht am einzelnen iPad ist unhandlich.
- `shots --frames` zeigt Endlos-Bewegungen (`repeat: -1`) stehend.
- Vercel-Einrichtung durch Vincent (Schrittliste in `README.md`).
