# Studio – Regeln für Claude

## Was Studio ist

Studio ist Vincents Sammlung aller Präsentationen und die Werkstatt, in der **Claude** sie baut (Vite + React + TypeScript,
Motion & Grafik). Es gibt keinen Editor.

- **Claude** baut und ändert Decks über Dateien und Kommandozeile, sieht sie über Screenshots an und prüft sie automatisch.
- **Vincent** sieht Decks an (iPad/iPhone über die gehostete Version, am Rechner über `npm run dev`), präsentiert und
  macht Anmerkungen. Mehr nicht – kein Verschieben, kein Text-Bearbeiten. Anmerkungen arbeitest du auf Zuruf ab.
- Decks: Schule/Uni, Kunden & Pitches, Portfolio, Archiv (alte HTML-Präsentationen). Jedes Deck ist gestalterisch frei.

Weiterführend: `STYLE.md` (Gestaltung – **vor jedem neuen Deck lesen**), `EXTENDING.md` (Themes, Layouts, Bausteine,
Engine erweitern), `UMBAU.md` (Umbau zu Studio 2), `PLAN.md` (Gesamtplan, Editor-Teil überholt), `README.md` (für Vincent).

## Befehle (im Ordner `studio/`)

| Befehl | Zweck |
|---|---|
| `npm run new -- <name> [--template <vorlage>] [--title "…"] [--category schule\|kunde\|portfolio\|archiv\|demo] [--theme <theme>]` | Deck anlegen. Ohne `--template`: eine Titelfolie (Theme per `--theme`, Standard `silber`). Mit Vorlage (`portfolio`, `angebot`, `pitch`, `vortrag`) gilt deren Theme. |
| `npm run inspect -- <deck> [--slide <id>]` | Text-Gliederung: Folien, Elemente mit Rahmen und Textanfang, Klick-Schritte, Übergänge, offene Anmerkungen. Mit `--slide` eine Folie ausführlich. **Vor jeder Änderung** statt die ganze JSON zu lesen. |
| `npm run validate [-- <deck>]` | Schema, Dateien, Brand-Tokens von Decks, Brand-Kit, Themes, Layouts, Bausteinen, Vorlagen. |
| `npm run audit [-- <deck> [--slide <id>]] [--hints-off]` | Automatische Sichtprüfung im Browser (siehe „Audit“). Ohne Deck: alle Decks und Vorlagen. Fehler → Exit-Code 1. |
| `npm run shots -- <deck>` | Jede Folie als PNG nach `shots/<deck>/` (Endzustand). |
| `… --steps` | zusätzlich der Stand nach jedem Klick (`<nr>-<folie>-klick-<n>.png`, `n` = Klicks; 0 = nach dem automatischen Ablauf). |
| `… --slide <id>` | nur diese Folie. |
| `… --sheet` | Kontaktbogen: alle Folien nummeriert in einem Bild (`_sheet.png`, ab 13 Folien `_sheet-<n>.png`). Mit `--slide` nur diese. |
| `… --slide <id> --frames <n> [--step <k>]` | Filmstreifen: `n` (2–24) Bilder über die Dauer eines Schritts (`k`: 0 = beim Betreten, 1… = Klick; Standard: erster Schritt mit Dauer). |
| `… --notes` | nur Folien mit offenen Anmerkungen, Markierungen eingezeichnet (Nummer wie in `npm run notes`). Mit `--sheet` im Kontaktbogen. |
| `npm run notes [-- <deck>]` | Ohne Deck: Übersicht aller Decks mit offenen Anmerkungen. Mit Deck: offene Anmerkungen mit Kontext. `--all` auch erledigte, `--json` Rohdaten. |
| `npm run notes -- <deck> --done <id> "<Antwort>"` | Anmerkung abhaken (Status `done`, `reply`, `doneAt`). |
| `npm run pdf -- <deck> [--steps]` | PDF nach `exports/<deck>.pdf`, eine Seite pro Folie (Endzustand); `--steps` eine Seite pro Klick-Schritt. Text im PDF ist Bild. |
| `npm run pptx -- <deck>` | PowerPoint nach `exports/<deck>.pptx` (Text/Bilder/Formen/Notizen nativ, Effekte als Bild, keine Animationen). |
| `npm run publish -- <deck> [--preview]` | Eigenständiger Web-Player nach `published/<deck>/` (mit Animationen). |
| `npm run schema` | JSON-Schemas neu erzeugen – **nach jeder Änderung in `src/schema/*.ts`**. |
| `npm run check` | Schema aktuell, Typen, Lint, `validate`, `audit`. Muss vor jedem Commit grün sein. |
| `npm run dev` / `dev:remote` | App starten (http://localhost:5173; `dev:remote` auch im WLAN). Änderungen an Decks erscheinen live. |
| `npm run build:cloud` | Gehostete App (Vercel) nach `dist/`. |

Screenshots, Audit, PDF und PowerPoint brauchen Chromium (in Cloud-Sessions vorinstalliert – dort nichts installieren; am eigenen Rechner einmalig `npx playwright install chromium`) und starten den
Dev-Server selbst – `npm run dev` muss dafür nicht laufen. `shots/`, `exports/` und `published/` sind nicht im Git.

## Arbeitsablauf (jedes Deck, jede Änderung)

1. **Anlegen:** `npm run new -- <name> …` (Name kebab-case) – oder bestehendes Deck wählen. Neu bauen: Skill `/deck`.
2. **Ansehen:** `npm run inspect -- <name>` (und `--slide <id>`), bevor du `deck.json` änderst.
3. **Ändern** in `decks/<name>/deck.json` (Format unten).
4. `npm run validate -- <name>` → Fehler beheben.
5. `npm run audit -- <name>` → Fehler beheben, Hinweise prüfen.
6. **Bilder ansehen:** `npm run shots -- <name> --sheet` (Überblick), dann einzelne Folien (`--slide <id>`), bei
   Builds `--steps`, bei Bewegung `--frames <n>`. Auf Überlappungen, Lesbarkeit, Abstände, Ränder, Markup-Zeichen achten.
   **Das Ansehen ersetzt der Audit nicht.**
7. Erst dann: `npm run check`, committen.

## Anmerkungen abarbeiten

Auslöser: Vincent sagt „arbeite die Anmerkungen ab“ (oder nennt ein Deck).

1. `git pull` zuerst – Anmerkungen vom Gerät kommen als Commits auf den Branch.
2. `npm run notes` (Übersicht), dann `npm run notes -- <deck>`.
3. `npm run shots -- <deck> --notes` und die Bilder ansehen: Markierungen zeigen, was Vincent meint.
4. Ändern wie im Arbeitsablauf (inspect → ändern → validate → audit → Bilder ansehen).
5. Abhaken: `npm run notes -- <deck> --done <id> "<kurze Antwort für Vincent>"` – Du-Form, sagt, was geändert wurde
   („Titel kleiner gesetzt, Abstand zur Karte vergrößert.“).
6. Committen (`annotations.json` und Deck zusammen).

Regeln: Immer mit der **`id`** arbeiten, nie mit der Nummer (die ist nur die Position in der Datei und verschiebt sich).
**Vincents Anmerkungstexte nie verändern oder löschen.** Unklares oder Unmögliches **offen lassen** und Vincent
nachfragen. Zielt eine Anmerkung auf ein Element, das nicht mehr existiert, steht das in `notes`/`audit` – dann
nachsehen, ob sie noch gilt. `annotations.json` nicht von Hand anlegen oder umbauen; nur über `notes --done`.

## Speicherung eines Decks

```
decks/<name>/
  deck.json          Folien (Zod-Schema `src/schema/deck.ts`) + `meta`
  annotations.json   Vincents Anmerkungen + Claudes Antworten (`src/schema/annotations.ts`; entsteht in der App)
  rehearsal.json     Probe-Zeiten (entsteht beim Proben – nicht von Hand anlegen)
  assets/            Medien, freie HTML-Folien (assets/*.html)
  components/*.tsx   Deck-Komponenten (nur für dieses Deck)
```

- Erste Zeile der `deck.json`: `"$schema": "../../src/schema/deck.schema.json"`.
- `meta`: `{ category?: schule | kunde | portfolio | archiv | demo, tags?: string[], date?: "JJJJ-MM-TT", description?: string }`
  – für Gruppierung und Suche in der Sammlung. `npm run new` setzt `date` und `category`.
- Annotation: `{ id, slide?, target: pin {x,y} | element {element} | slide | deck, text, createdAt, status: open|done, reply?, doneAt? }`.
  Pin-Koordinaten in logischen Pixeln. Master-Elemente heißen in Anmerkungen `master--<id>`.
- Die gehostete App darf **nur `annotations.json` und `rehearsal.json`** schreiben (`allowed()` in `api/studio.ts`), nie
  Decks, Brand-Kit oder Medien. Alles andere schreibt Claude und committet es.

## Deck bauen: Format-Regeln

- Koordinaten sind **logische Pixel**: 16:9 = 1920×1080, 4:3 = 1440×1080.
- Farben als **Token** (`"brand.accent"`, `"brand.text"` …); feste Hex-Werte nur bewusst. Eigene Farbwelt eines Decks:
  `deck.colors` (Hex je Token, überschreibt Brand-Kit und Theme; fertige Sätze in `templates/palettes.json`).
  **Neue Paletten Vincent immer erst als gerenderte Beispiele zeigen** (siehe `EXTENDING.md`).
- Text: `style` aus der Typo-Skala (`display`, `title`, `heading`, `subtitle`, `body`, `caption`, `label`); `fontSize` nur
  überschreiben, wenn nötig – besser deckweit `textStyles` (Felder `font`, `size`, `weight`, `lineHeight`, `letterSpacing`,
  `color`, `uppercase`). Inline `**fett**`, `*kursiv*`, `***beides***` gelten nur **innerhalb einer Zeile** (bei `\n` jede
  Zeile einzeln markieren). Parser: `src/engine/markup.ts`.
- IDs (Folien, Elemente) kebab-case, sprechend, pro Ebene eindeutig. Reihenfolge der `elements` = Ebenen (erstes ganz hinten).
- Assets: `assets/…` (Deck) oder `brand/…` (Brand-Kit). Videos < 100 MB, optimierte Web-Versionen. Datei-URLs im Code immer
  über `assetUrl()`. Fehlt ein Bild: `brand/platzhalter.svg` und in den Notizen vermerken.
- `masters`: `[{ id, name?, background?, effects?, elements }]` auf Deck-Ebene, Folie nutzt `"master": "<id>"`. Master-Elemente
  liegen hinter den Folienelementen (gesperrt, ohne Builds). Für Wiederkehrendes (Logo, Linie, Kapitelmarke) statt Kopien.
- `group`: gleicher Schlüssel an mehreren Elementen – rein organisatorisch, ohne Wirkung auf Rendering.
- Themes können Brand-Tokens umstellen (`papier`: hell). Logos deshalb als Icon `brand/logo-mono.svg` mit `"color": "brand.text"`.
- Gestaltung ist **pro Deck frei**: Das Brand-Kit (Silbergelatine, Bricolage Grotesque + DM Sans, Sucher-Logo) ist eine Vorlage
  unter mehreren, vor allem für Kundendecks – kein Pflichtlook. Hinweise für freie Looks: `STYLE.md`.
- Aus Vorlage: `npm run new -- … --template`, Layouts aus `templates/layouts/` (`"layout": "<name>"`), Bausteine aus
  `templates/blocks/` (`intro`, `kapitel-trenner`, `abspann`, `logo-reveal`, `counter`, `galerie`).

## Freie Folien

| Wann | Weg |
|---|---|
| Fertige HTML-Seite, alte Präsentation, eigenständiges Stück | Element **`html`**: `{ "type": "html", "src": "assets/x.html", "interactive"?: true, "frame": … }` |
| Eigene Grafik/Logik mit React, GSAP, Canvas, die zur Engine gehört | **Deck-Komponente** `decks/<name>/components/<Name>.tsx` + Element `custom` |
| Alles, was das Schema kann | normales Element im Schema – immer vorziehen |

- `html`: iframe (sandbox). Die Datei muss **in sich geschlossen** sein (CSS, Skripte, Bilder, Schriften eingebettet oder `data:`-URL) –
  **keine relativen Unterressourcen**, sie werden gehostet nicht gefunden. Läuft gehostet sofort (Service Worker `public/sw.js`,
  ohne neuen Build). Standard nur Anzeige (Folie bleibt klick- und wischbar); `interactive: true` bedient die Seite im Rahmen;
  weiter geht es über die Bedienleiste, die Tastatur (solange der Fokus nicht im Rahmen liegt) oder
  `parent.postMessage({ studio: 'next' }, '*')` (`'prev'` = zurück). Altes: ein Deck mit einer Folie und einem
  formatfüllenden `html`-Element (Beispiel `decks/widerstand`; die Root-`index.html` dafür kopieren, nie ändern).
- Deck-Komponenten: wie `custom/<Name>.tsx`; `default` (React-Komponente mit `CustomProps<P>` aus `src/engine/customTypes.ts`), optional
  `schema` (Zod für `props`; Fehler erscheinen als Platzhalter, der Audit meldet sie) und `meta`. Größe über `width`/`height`,
  Dateien über `assetUrl("assets/…")`, `mode`: `view` | `thumb` | `present` | `render` – in `thumb`/`render` nichts Endloses starten.
  Deck-Komponenten haben Vorrang vor globalen gleichen Namens (`custom/`). Sie werden zur Bauzeit eingesammelt: **gehostet erscheinen
  sie erst nach dem nächsten Vercel-Build** (also nach Push/Merge). Beispiel: `decks/motion-demo/components/`, global `custom/FilmStrip.tsx`.

## Audit (`npm run audit`, Teil von `check`)

Misst jede Folie im **Endzustand** im echten Layout (Schwellen in `server/audit.ts`). Fehler lassen `check` scheitern, Hinweise nicht.

| Art (`auditIgnore`) | Prüfung | Schwelle |
|---|---|---|
| `overflow` | Text läuft über seinen Rahmen (echte Textausdehnung) | Fehler ab 6 px drüber |
| `outside` | Element ragt aus der Folie | ganz draußen: Fehler; teilweise (> 2 px): Text Fehler, sonst Hinweis |
| `overlap` | Textelemente überlappen | Fehler ab ≥ 6×6 px und ≥ 10 % des kleineren Textes |
| `small-text` | zu kleine Schrift | < 18 px Fehler, < 22 px Hinweis |
| `contrast` | Text gegen das gezeichnete Bild dahinter | < 3:1 Fehler; < 4,5:1 Hinweis (nur Schrift < 32 px) |
| `missing-file` | Bild/Video lädt nicht, Platzhalter statt Inhalt (z. B. fehlerhafte Komponente), fehlende Datei | Fehler |

Dazu Hinweise auf Anmerkungen, deren Folie oder Element es nicht mehr gibt. **Bewusste Ausnahme** am Element:
`"auditIgnore": ["overflow", …]` – nur mit Grund.

**Grenzen:** Geprüft wird nur der Endzustand (Zwischenbilder, Animationen, Elemente mit Ausblendung `build.out` und gedrehte
Texte nicht auf Überlappung/Überlauf). Der Inhalt von `html`-Elementen (iframe) wird nicht angesehen. Gleiche Farben, schlechter Aufbau,
Bildkomposition, Hierarchie, Ton: **sieht nur das Auge.** Der Audit ersetzt das Ansehen der Bilder nicht.

## Builds und Übergänge (wie die Engine sie liest)

- Reihenfolge der Builds = Reihenfolge der `elements` (oder `build.order`). Ausblendungen kommen nach allen Einblendungen.
- `trigger`: `click` startet einen neuen Klick-Schritt; `withPrevious` gleichzeitig mit dem vorigen, `afterPrevious` direkt nach
  dessen Ende. Builds vor dem ersten `click` laufen **automatisch** beim Betreten der Folie.
- Presets: `fade`, `rise`, `blurRise` (Signature „Seide“), `scaleIn`, `maskReveal` (mit `direction`), `wordByWord`, `lineByLine`,
  `charByChar`, `typewriter`, `scramble`, `assemble` (nur Text), `drawLine` (Linien, Pfeile, Lucide-Icons), `countUp` (erste Zahl
  im Text, „1.250“), `kenBurns` (Bilder; lang – nicht mit `afterPrevious` dahinter verketten), `grow` (Charts).
- `transition` gilt für den Übergang **zu** dieser Folie: `blurDissolve`, `dissolve`, `magicMove`, `push`, `zoom`, `maskReveal`,
  `whipPan`, `camera`, `lightLeak`, `glitch`.
- Magic Move: Elemente mit gleichem `match` auf aufeinanderfolgenden Folien fließen ineinander (Text richtet sich an der sichtbaren
  Textkante aus). Gleichartige Formen, Icons, Bilder (gleiche Datei) verwandeln sich direkt (Position, Größe, Drehung, Farbe, Rundung).
  Der eigene Einblend-Build wird übersprungen.
- Icons: Lucide-Namen in kebab-case (`camera`, `aperture`, `film` …).
- `camera`: Kamera fliegt zwischen den `world`-Positionen (x/y logische Pixel, `z` Tiefe, `rotate`, `scale`); ohne `world` liegen
  Folien auf einer Linie (1,25 Folienbreiten Abstand). Elemente mit `depth` erzeugen Parallax. `lightLeak`: Licht in Akzentfarbe, sparsam.

## Freie Bewegung & Szenen

- `motion` an jedem Element: Liste von Spuren, zusätzlich zu `build`. Beispiel-Deck: `decks/motion-demo`.
- Felder: `step` (0 = automatisch beim Betreten, 1 = erster Klick …), `at` (Start in ms im Schritt), `duration` (ms, Standard 800), `ease`,
  und **eins von** `from`/`to`, `keys` (≥ 2 Zustände, optional `t` 0–1, `ease` je Abschnitt) oder `path` (SVG-Pfad in Folienkoordinaten,
  `orient: true` dreht mit). `repeat` (−1 = endlos, läuft neben den Klicks), `yoyo`, `repeatDelay`.
- Eigenschaften (Abweichung von der Ruhe-Position `frame`): `x`, `y`, `z`, `scale`, `scaleX`, `scaleY`, `rotate`, `rotateX`, `rotateY`,
  `skewX`, `skewY`, `opacity`, `blur` (px), `color`, `fill`. Nur `from` = hereinkommen (endet in der Ruhe-Position); nur `to` = hinbewegen.
- **Frame = Ruhe-Position.** Bewegungen möglichst mit `from` bauen, sodass sie dort enden – dann stimmen Vorschaubilder (`shots`, Sammlung),
  PDF und PowerPoint mit dem Endzustand überein. Endlos-Bewegungen zeigt `--frames` stehend.
- Kurven: `smooth`, `spring`, `spring(0.4)` (Nachschwingen 0–0.95), `bounce`, `elastic`, `back`, `linear`, `in`, `out`, `inOut`,
  `cubic-bezier(x1,y1,x2,y2)`, `wiggle(n)`, `steps(n)`.
- **Szene**: `slide.scene = { loop?, duration? }` – die Folie läuft von selbst wie ein Film: Builds nach Zeit (Klick-Auslöser werden „danach“),
  `step` zählt nicht, `at` ab Folienbeginn. Ein Klick geht zur nächsten Folie. Engine: `src/engine/motion.ts`, `computeSteps` in `timeline.ts`.

## Kinetische Typo, Pfade, Daten

- Text-Builds `charByChar` (mit `direction`), `typewriter`, `scramble`, `assemble` (als `out` zerfällt der Text).
- `split: "char" | "word" | "line"` + `stagger` (ms, Standard 40) + `staggerFrom` (`start`/`end`/`center`/`random`) an einer Bewegung, z. B. Welle:
  `{ "step": 1, "split": "char", "stagger": 45, "duration": 700, "repeat": -1, "yoyo": true, "to": { "y": -28 } }`.
- Element `path`: `d` (SVG-Pfad im `viewBox`, Standard Rahmengröße), `stroke { color, width }`, `fill`, `lineCap`; Build `drawLine`. Formwandel per
  Bewegung `to: { d }` oder Magic Move zwischen zwei `path` mit gleichem `match` (**gleicher viewBox**). `text: { content, style?, fontSize?, color?,
  offset? (0–100 %), anchor? }` setzt Text auf den Pfad; Bewegung `textOffset` lässt ihn laufen. `draw` (0–1) zeichnet Konturen an/ab.
- Daten-Magic-Move: zwei `chart` gleicher Art mit gleichem `match` auf aufeinanderfolgenden Folien (Übergang `magicMove`); gleiche Punktezahl wirkt am besten.
- `chart`: `bar` | `line` | `donut`, `data` = `[{ label, value, color? }]`, `unit`, `max`, `showValues`, `showLabels`; Build `grow`.
- `lottie`: `src` (Bodymovin-JSON in `assets/`), `loop`, `speed`, `posterFrame`; mit Einblend-Build startet es erst mit dem Build (Videos ebenso).

## Partikel, Generativ, Looks, Physik, Effekte

- `particles` (WebGL): `preset` `dust`, `snow`, `sparks`, `bokeh`, `confetti`, `stars`, `shape` (`shape.text` mit `shape.style` oder Bild `shape.src`);
  optional `count`, `size`, `speed`, `colors` (Tokens), `opacity`, `form` (0–1). Build `assemble` setzt zusammen, als `out` zerfällt es. Rahmen = Bereich.
- Generativ (WebGL): Hintergrund `{ "type": "generative", "pattern": … }` oder Element `generative` (`radius`). `pattern`: `flow`, `noise`, `waves`, `grid`,
  `rings`, `plasma`; `colors` (erste = Grund), `speed`, `scale`, `intensity`, `animate`.
- Shader-Looks: Folie `effects` `distort`/`chromatic`/`glitch` (`amount`, `speed`, `scale`), Element `looks: [{ type, amount, speed?, scale? }]`. Kosten iPad-Leistung.
- Physik: Bewegung mit `physics` `{ gravity?, bounce?, friction?, velocity?, spin?, floor?, walls?, collide? }` – fällt aus der `from`-Lage, vorab berechnet,
  Standarddauer 3 s; `frame` = wo es ungefähr liegen bleibt.
- Hintergrund `meshGradient` = Licht-Verlauf (Tokens, erste = Grund, `animate`). `effects`: `grain`, `vignette`, `letterbox`, `lightSweep`, `float`
  (Elemente mit `depth`), `colorLook`; Stärken 0–1, skaliert mit `intensity` des Decks (0.3 = Standard).
- Formen: `glass` (0–1) = Milchglas, nur über Bildern/Verläufen. Jedes Element: `depth` (−10…10), `tilt { x, y }` in Grad.
- Motion-Charakter: *alles erlaubt* (Stufen in `STYLE.md`); für Schule/Uni (iPad am Beamer) leichtgewichtig.

## Code-Aufbau

- `src/schema/` – Format (gemeinsam für App, Server, Skripte). Schema-Änderungen rückwärtskompatibel, `version` nur bei Brüchen; danach `npm run schema`.
- `src/engine/` – Rendering (`SlideView`), Builds (`timeline.ts`), Bewegung, Übergänge, Master (`masters.ts`), Komponenten-Registry (`custom.tsx`).
- `src/view/` – Deck-Ansicht `#/deck/<name>` (Folie, Folienleiste, Builds durchklicken), Anmerkungen (`AnnotationLayer`, `Composer`, `NotesPanel`,
  `annotationStore`), Teilen-Menü, Hilfen für Zuordnung (`locate.ts`, auch von `notes`/`inspect`/`shots`/`audit` genutzt).
- `src/present/` – Präsentation, Referentenansicht (`#/presenter/<deck>`), Handy-Fernbedienung (`#/remote/<deck>`), Probe-Modus, `RenderView`
  (`#/render/…`, nackte Folie für Screenshots/Audit/PDF/PowerPoint). `src/app/` – Routing, Sammlung. `src/ui/` – App-Designsystem.
- `src/api/` – Zugriff der App auf Daten: lokal über `/api` des Dev-Servers, gehostet (`src/api/cloud/`) über die GitHub-API.
- `server/` – Dev-Server-Plugin und Dienste der Werkzeuge: `decks.ts`, `annotations.ts`, `audit.ts`, `sheets.ts`, `cli.ts`, `publish.ts`, `pptx.ts`,
  `showPlugin.ts` (Show-Kanal für Referent/Handy). `scripts/` – die `npm run`-Werkzeuge. `api/studio.ts` – Vercel-Funktion.
- `templates/` – Themes, Layouts, Bausteine, Deck-Vorlagen, Paletten (`EXTENDING.md`). `custom/` – globale Komponenten. `brand/` – Brand-Kit. `public/sw.js` – Service Worker (Medien gehostet).
- UI-Texte Deutsch, Du-Form. Die alte Präsentation im Repo-Root (`../index.html`) **nicht anfassen**.

## Präsentieren, Proben

- Publikumsfenster (`Present.tsx`) sendet seinen Stand über `src/present/sync.ts`, Referentenansicht und Handy senden Befehle; der Dev-Server verteilt
  alles (`npm run dev:remote` für Geräte im WLAN). Gehostet gibt es keine Fernbedienung über das Internet.
- Probe-Zeiten: `decks/<deck>/rehearsal.json` (`src/schema/rehearsal.ts`, `targetMinutes` = geplante Dauer).

## Gehostet (Vercel)

- `npm run build:cloud` (`--mode cloud`, `vercel.json`, Root `studio`). Kein Dev-Server: `src/api/client.ts` schaltet mit `CLOUD` auf `src/api/cloud/backend.ts` um
  (GitHub-REST: Baum + Blobs lesen, Contents-API schreiben, ein Commit pro Datei); Abgleich alle 15 s.
- Der GitHub-Schlüssel liegt nur serverseitig: `api/studio.ts` (`GITHUB_TOKEN`, `STUDIO_PASSWORD`, optional `STUDIO_REPO`/`STUDIO_BRANCH`/`STUDIO_DIR`).
  Wege: `login`, `logout`, `session`, `gh/<pfad>` (nur freigegebene Pfade, Schreiben nur `annotations.json`/`rehearsal.json` auf dem eigenen Branch),
  `media?path=` (Datei roh, HTML mit Sandbox-Header). Neue GitHub-Zugriffe der App in `allowed()` freigeben.
- Medien laufen über den Service Worker `public/sw.js` – Datei-URLs immer über `assetUrl()`. Nicht gehostet: Web-Player, PowerPoint, PDF, Fernbedienung (nur am Rechner).
- Was Claude pusht, erscheint gehostet nach ≤ 15 s (Deck-Komponenten erst nach dem Vercel-Build). Anmerkungen vom Gerät liegen als Commits auf dem Branch → `git pull`.

## Teilen & Export

- Web-Player: `server/publish.ts` baut `player.html` + `src/player/main.tsx` mit `base: './'`; Deck, Brand-Kit, Theme als Modul fest eingebaut, benutzte Medien
  kopiert. Datei-URLs deshalb über `assetUrl()`/`import.meta.env.BASE_URL`, nie mit `/` beginnen.
- PowerPoint: `server/pptx.ts` rendert über `#/render/…` (Endzustand). Text, Raster-Bilder, Rechteck/Ellipse/Linie/Pfeil, MP4/MOV, Notizen nativ; Effekte, SVG, Icons,
  Charts, Lottie, `html`, Komponenten, geneigte Elemente als Bild; am Folienende ausgeblendete Elemente fehlen. 1 px = 0,5 pt.
- Das Teilen-Menü in der Deck-Ansicht (`ShareMenu.tsx`, nur lokal) ruft `POST /api/decks/<name>/publish` und `GET …/export.pptx` auf.
