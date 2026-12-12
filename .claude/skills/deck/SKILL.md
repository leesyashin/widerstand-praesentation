---
name: deck
description: Baut oder ändert eine Präsentation in Studio (studio/decks/<name>/deck.json) aus einem Briefing und arbeitet Vincents Anmerkungen ab – anlegen, Gliederung ansehen, Folien setzen, automatisch prüfen (validate, audit), Screenshots ansehen, committen. Aufrufen mit /deck oder wenn Vincent ein neues Deck, eine Präsentation oder Folien möchte, ein bestehendes Deck ändern will („Folie 4 ruhiger“, „Kapitel 2 mit Kamerafahrt“) oder sagt „arbeite die Anmerkungen ab“, „Anmerkungen“, „schau dir meine Anmerkungen an“.
---

# /deck – Präsentationen in Studio bauen und Anmerkungen abarbeiten

Alles passiert im Ordner `studio/`. Lies zuerst `studio/CLAUDE.md` (Befehle, Format, Audit, Anmerkungen) und – bei einem **neuen** Deck –
`studio/STYLE.md` (Gestaltung, Motion, freie Looks). Studio hat keinen Editor: Vincent sieht an, präsentiert und macht Anmerkungen,
**du** baust und änderst über Dateien und Kommandozeile.

Wähle den Teil:
- Vincent will ein neues Deck oder Folien → **A. Deck bauen**
- Vincent will etwas an einem bestehenden Deck ändern → **B. Gezielt ändern**
- Vincent sagt „arbeite die Anmerkungen ab“ / „Anmerkungen“ → **C. Anmerkungen abarbeiten**

## A. Deck bauen

### 1. Briefing klären
Nur nachfragen, was wirklich fehlt (höchstens 2–3 Fragen auf einmal):
- **Art:** Schule/Uni, Kunde/Pitch, Portfolio, Archiv (alte HTML-Präsentation) → `--category schule|kunde|portfolio|archiv`.
- **Ziel und Publikum**, **Dauer** bzw. Folienzahl (Faustregel 1–2 Minuten pro Folie), **Inhalt** (Kernaussagen, Zahlen, Bilder/Videos – liegen sie vor?).
- **Look:** Brand-Kit (Vorlage unter mehreren) oder eigene Gestaltung (Palette, Schrift)? Ton: ruhig/sachlich, filmisch, hell/luftig, verspielt?
  Für Schule/Uni (iPad am Beamer) leichtgewichtig bauen. Fehlen Bilder: `brand/platzhalter.svg` und in den Notizen vermerken.

### 2. Anlegen
| Anlass | Vorlage | Theme |
|---|---|---|
| Showreel, Portfolio, Bewerbung | `portfolio` | `kino` |
| Kundenangebot, Arbeitsstand | `angebot` | `sachlich` |
| Idee verkaufen, Startup, Projektantrag | `pitch` | `silber` |
| Vortrag, Workshop, Lehre | `vortrag` | `papier` |

```bash
cd studio
npm run new -- <name> --template <vorlage> --title "…" --category <art>   # aus Vorlage
npm run new -- <name> --title "…" --category <art> --theme <theme>          # leere Titelfolie
```
Ein Theme kann die Palette umstellen – Farben deshalb als **Token** setzen. Eigene Farbwelt: `deck.colors` und `textStyles` (STYLE.md → Freie Looks).
Eine alte HTML-Präsentation aufnehmen: Datei nach `decks/<name>/assets/` kopieren (nie die Root-`index.html` ändern), `html`-Element, `interactive: true`.

### 3. Deck schreiben
1. `npm run inspect -- <name>` – Gliederung der Vorlage ansehen; Inhalte in `decks/<name>/deck.json` ersetzen/ergänzen.
   Neue Folien aus `templates/layouts/` ableiten (Elemente und Koordinaten übernehmen, `"layout": "<name>"`).
2. **Gliederung:** Titel – Kapitel – Inhalt – Abschluss. Eine Idee pro Folie, höchstens ~30 Wörter Fließtext.
3. Layouts (16): `titel`, `kapitel`, `agenda`, `statement`, `zitat`, `bild-vollbild`, `bild-text`, `galerie`, `drei-punkte`, `grosse-zahl`, `chart`,
   `vergleich`, `ablauf`, `ueber-mich`, `kontakt`, `abschluss`. Bausteine (`templates/blocks/`): `intro`, `kapitel-trenner`, `abspann`, `logo-reveal`,
   `counter`, `galerie`.
4. Wiederkehrendes (Logo, Linie, Kapitelmarke) als **Master**; Typo deckweit über `textStyles`.
5. **Motion nach STYLE.md** (Stufe aus dem Briefing; ohne Angabe **Ruhig**): Headlines `blurRise`, Karten/Listen `rise`, Zitate `maskReveal`;
   Zusammengehöriges `withPrevious`; ≤ 4 Klicks pro Folie; Übergang `blurDissolve`, `magicMove` bei gleichem `match`, `lightLeak`/`camera`
   nur an Kapitelwechseln. Mehr (Pfade, Szenen, kinetische Typo, Partikel, Physik …): Felder in `studio/CLAUDE.md`, Beispiel `decks/motion-demo`.
6. **Freie Folien:** fertige HTML-Seite → `html`-Element (in sich geschlossen, keine relativen Unterressourcen); eigener React-Code →
   Deck-Komponente `decks/<name>/components/` (gehostet erst nach dem nächsten Vercel-Build); sonst Schema.
7. Sprechernotizen (`notes`) für jede Inhaltsfolie: ein, zwei Sätze. Eigene Medien nach `decks/<name>/assets/` (Videos < 100 MB).

### 4. Prüfen (Pflicht, in dieser Reihenfolge)
```bash
cd studio
npm run validate -- <name>           # Schema, Dateien, Brand-Tokens
npm run audit -- <name>              # Überlauf, außerhalb, Überlappung, zu klein, Kontrast, fehlende Dateien
npm run shots -- <name> --sheet      # Kontaktbogen: Überblick über alle Folien
npm run shots -- <name> --slide <id>             # eine Folie groß
npm run shots -- <name> --slide <id> --steps     # Stand nach jedem Klick
npm run shots -- <name> --slide <id> --frames 6  # Filmstreifen einer Animation
```
Fehler des Audits beheben (Hinweise prüfen; bewusste Ausnahmen mit `auditIgnore` am Element, nur mit Grund). **Die Bilder dann wirklich ansehen** –
der Audit prüft nur den Endzustand und nicht den Inhalt von `html`-Elementen, und er sieht keine Gestaltung: Hierarchie, Ränder
(≥ 160 px seitlich, ≥ 120 px oben/unten im Brand-Look), Bildwirkung, sichtbare Markup-Zeichen (`*kursiv*` gilt nur innerhalb einer Zeile).
Korrigieren, erneut prüfen. Zuletzt `npm run check`.

### 5. Abschluss
`git add` der Deck-Dateien, committen (Nachricht auf Deutsch im Stil von `git log --oneline`; nicht pushen, außer Vincent will es). Kurz berichten:
Deckname, Gliederung (eine Zeile pro Folie), Theme/Look, was noch fehlt (Bilder, Zahlen). Vincent sieht das Deck in der App (`npm run dev` oder
gehostet nach dem Push).

## B. Gezielt ändern
„Folie 4 ruhiger“, „Zahlen hochzählen lassen“, „Kamerafahrt zwischen Kapitel 2 und 3“: `npm run inspect -- <name> --slide <id>`, nur die
betroffenen Folien in der `deck.json` ändern, Regeln des Decks beachten (ein freier Look behält seine Palette), dann `validate` → `audit` →
`shots --slide <id>` ansehen → `check` → committen.

## C. Anmerkungen abarbeiten
1. `git pull` – Anmerkungen vom Gerät kommen als Commits.
2. `npm run notes` (Übersicht aller Decks), dann `npm run notes -- <deck>` (offene Anmerkungen mit Folie, Element, Pin-Lage).
3. `npm run shots -- <deck> --notes` und die Bilder ansehen (Markierungen zeigen, was gemeint ist).
4. Ändern wie in B (inspect → ändern → validate → audit → Bilder ansehen).
5. Abhaken: `npm run notes -- <deck> --done <id> "<kurze Antwort für Vincent>"` – Du-Form, was geändert wurde („Titel kleiner gesetzt, mehr Abstand zur Karte.“).
6. Mit `npm run check` prüfen und committen (`annotations.json` und Deck zusammen).

Immer mit der **`id`** arbeiten, nicht mit der Nummer. **Vincents Anmerkungstexte nie verändern oder löschen.** Unklares oder Unmögliches **offen
lassen** und Vincent in der Antwort an ihn kurz nachfragen. Am Ende berichten: was geändert, was offen geblieben ist und warum.
