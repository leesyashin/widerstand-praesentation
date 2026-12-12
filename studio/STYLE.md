# Stil-Bibel

> Wird mit jeder Präsentation geschärft. Claude liest diese Datei vor jedem neuen Deck.
> Die Gestaltung ist **pro Deck frei**: Das Brand-Kit unten ist eine Vorlage unter mehreren (vor allem für Kundendecks und Vincents
> eigenes Auftreten), kein Pflichtlook. Die Abschnitte Komposition, Typografie und Motion gelten als Handwerk für jedes Deck;
> „Freie Looks“ weiter unten sagt, was dabei fest bleibt.

## Haltung

**Subtil & elegant ist der Standard** – ruhig, präzise, hochwertig, wie eine Apple-Keynote mit dem Blick eines
Filmemachers. Filmische Mittel (Grain, Light Leaks, Kamerafahrten, Letterbox) sind dort Gewürz, nicht Hauptgericht.

**Aber: alles ist erlaubt** (Vincent, Phase 8). Wünscht er mehr – „verspielt“, „laut“, „Showreel“, „Spektakel“ –,
gilt für dieses Deck bzw. diese Folie die passende Motion-Stufe unten, inklusive Wackeln, Hüpfen, Drehen, 3D.
Ohne Angabe: Stufe **Ruhig**.

| Motion-Stufe | Wann | Was |
|---|---|---|
| **Ruhig** (Standard) | Pitch, Vortrag, Kunde | Seide (`blurRise`), `smooth`, ≤ 4 Klicks, Regeln unten |
| **Ausdrucksstark** | Portfolio, Showreel-Momente | Pfade, Federn mit Nachschwingen (`spring(0.4)`), 3D-Drehungen, Szenen |
| **Spektakel** | Intro, Finale, Bühne | Alles: `bounce`, `elastic`, `wiggle`, Schleifen, Farbwechsel, schnelle Schnitte |

**Schule/Uni (iPad am Beamer):** Sagt Vincent, dass ein Deck für Schule/Uni ist, leichtgewichtig bauen: wenige
gleichzeitige Bewegungen, keine dauerhaften Schleifen auf vielen Elementen, Blur sparsam, Videos klein,
Shader-Looks (distort/chromatic/glitch) höchstens auf einer Folie, Partikel ≤ 1500, höchstens zwei WebGL-Ebenen
(Licht-Verlauf, Generativ, Partikel) pro Folie.

## Brand-Kit (eine Vorlage, festgelegt)

| Bereich | Wahl | Umsetzung |
|---|---|---|
| Farbpalette | **Silbergelatine** | Schwarzweiß mit warmem Silberton (`brand/brand.json`) |
| Schriftpaar | **Charakter-Grotesk** | Bricolage Grotesque (Headlines) + DM Sans (Text), lokal in `brand/fonts/` |
| Logo | **Sucher** | „VINCENT“ in Sucher-Ecken: `brand/logo.svg` (hell), `brand/logo-mono.svg` (einfarbig) |
| Motion | **Seide** | Signature-Build `blurRise`, Standard-Übergang `blurDissolve` |
| Signature-Effekt | **Licht-Verlauf** | Langsam fließender Mesh-Gradient in Silbertönen |

## Themes

| Theme | Charakter | Wofür |
|---|---|---|
| `silber` | Dunkel, Licht-Verlauf in Silbertönen – das Signature-Theme | Pitch, Standard |
| `kino` | Tiefschwarz, Kinobalken, Filmkorn, große Typo | Showreel, Portfolio |
| `sachlich` | Graphit, klare Typo, keine Effekte | Angebote, Arbeitsstände |
| `papier` | Hell, Papierweiß, dunkle Schrift, viel Weißraum | Vorträge, Workshops |

Pro Deck ein Theme (`npm run new -- <name> --theme <theme>` oder `--template`). Die Regeln unten gelten für alle; „dunkel/hell“ meint dann die Rollen (`brand.background`,
`brand.text`), die das Theme mit Farben belegt.

## Freie Looks (eigene Gestaltung pro Deck)

Ein Deck darf völlig anders aussehen als das Brand-Kit – Schul-Referat in Bunt, Kunden-Pitch im Corporate Design des Kunden,
Portfolio mit Foto-Vollflächen. Dafür gilt:

- **Tokens trotzdem über `deck.colors` und `textStyles`.** Eigene Farben als Satz in `deck.colors` (Hex je Token, überschreibt Brand-Kit und
  Theme) und eigene Schriftgrößen/-gewichte in `textStyles`, nicht als Hex und `fontSize` an jedem Element. Dann bleiben Layouts, Bausteine,
  Master und spätere Änderungen („Schrift größer“, „andere Akzentfarbe“) eine einzige Stelle. Eigene Schriften nach `decks/<name>/assets/`
  und in `textStyles.<stil>.font` benennen. Neue Paletten (für die Bibliothek) Vincent erst als Beispiele zeigen.
- **Lesbar am Beamer und auf dem iPad.** Mindestgrößen passend zum `audit`: nichts unter **22 px** (darunter Hinweis, unter **18 px** Fehler);
  Die Typo-Skala des Brand-Kits ist ein guter Maßstab (`body` 32, `caption` 24, `label` 22, `subtitle` 42 px). Kontrast mindestens **4,5:1** (unter 3:1 Fehler; große Schrift ab 32 px
  darf bis 3:1). Text über Bildern: Verlauf, Vignette oder Glas dahinter – der Audit misst gegen das tatsächlich gezeichnete Bild.
- **Ränder und Ordnung bleiben:** Text komplett auf der Folie, nichts Überlappendes, Rahmen so groß wie der Text (sonst `overflow`). Wer bewusst
  bricht (Text über den Rand, absichtliche Überlagerung), setzt `auditIgnore` am Element – mit Grund.
- **Eigene Sprache konsequent:** Ein Deck bekommt wenige Schriften (≤ 2), wenige Farben (Grund, Text, ein Akzent, ggf. eine zweite), ein Raster und
  eine Motion-Stufe. Zufallsmix wirkt unfertig.
- **Archiv-Decks** (`html`-Element) behalten ihr Original-Design; der Audit sieht dort nicht hinein.
- Nach dem Bau immer ansehen (`shots --sheet`): Der Audit findet Fehler, aber keinen schlechten Geschmack.

## Komposition

- **Eine Idee pro Folie.** Lieber eine Folie mehr als eine volle Folie.
- **Großzügiger Weißraum.** Ränder mindestens 160 px links/rechts und 120 px oben/unten (bei 1920×1080).
- **Starke Hierarchie:** eine klare Hauptaussage, alles andere ordnet sich unter.
- Raster: 12 Spalten, Abstände in Vielfachen von 8 px (bevorzugt 40, 48, 80, 120).
- Bilder und Videos dürfen randlos sein – Text darüber nur mit ausreichend Kontrast (Verlauf, Vignette, Glas).
- Höchstens ~30 Wörter Fließtext pro Folie. Zahlen groß, Erklärung klein.

## Typografie

- Headlines: `display` oder `title`, enge Laufweite, kurze Zeilen (max. 2–3 Zeilen).
- Kleine Labels (`label`) in Versalien mit weiter Laufweite – sparsam, als Kicker über Headlines.
- Fließtext: `body`, gedeckte Farbe (`brand.textMuted`) für Nebeninformation.
- Bricolage Grotesque hat viel Charakter: nur für Headlines und große Zahlen, nie für Fließtext.
- Kursiv für Betonung oder Zitate, nicht fett im Fließtext.
- Keine Silbentrennung in Headlines, keine Hurenkinder (Einzelwort in letzter Zeile).

## Farbe

- Grundton dunkel (`brand.background` #0b0b0c) mit hellem Text (`brand.text`); helle Folien
  (`brand.light` + `brand.ink`) als bewusster Kontrast, z. B. für Kapitel oder den Abschluss.
- Der Akzent ist **Silber** (`brand.accent` #e4ddcc), kein Signalfarbton: für Kicker, feine Linien, Logo-Ecken,
  Hervorhebungen. Auf hellen Folien ist er unsichtbar – dort `brand.ink` nehmen.
- `brand.accent2` (dunkles Graphit) nur in Verläufen und Licht.
- Farbige Fotos und Videos bei Bedarf mit `colorLook: "mono"` ins Brand holen. Farbe ist erlaubt, wenn sie
  der Inhalt ist (Kundenarbeit, Farbstimmung) – dann bewusst und folienweise.
- Verläufe weich und langsam, nie grell.

## Logo

- Auf dunklen Folien `brand/logo.svg` als Bild, auf hellen `brand/logo-mono.svg` als Icon mit `"color": "brand.ink"`.
- Seitenverhältnis ca. 3,9 : 1 (z. B. 234 × 60). Position bevorzugt unten links (x 160, y 930) oder zentriert auf
  Titel- und Schlussfolien. Nicht auf jeder Folie – Titel, Kapitel, Abschluss genügen.
- Das Logo ist eine Arbeitsversion aus DM Sans; Feinschliff (Kerning, eigene Zeichnung) ist jederzeit möglich.

## Motion

| Regel | Umsetzung |
|---|---|
| Eine Hauptbewegung pro Moment | Der Rest steht oder folgt gestaffelt (Stagger 60–90 ms) |
| Federn statt Bouncen | `smooth` als Standard, `spring` für Magic Move und Skalierung, kein sichtbares Überschwingen |
| Ruhige Dauer | `base` 500 ms für Builds, `slow` 800 ms für Headlines/Bilder, `cinematic` 1400 ms nur für Kamerafahrten |
| Lese-Richtung | Erst Headline, dann Detail. Bewegungen von unten nach oben oder links nach rechts |
| Signature-Build („Seide“) | `blurRise` für Headlines und Bilder, `rise` für Karten und Listen, `maskReveal` für Zitate |
| Übergänge | Standard `blurDissolve` oder `magicMove`. `camera`, `lightLeak`, `whipPan` nur an **Kapitelwechseln** |
| Builds pro Folie | Möglichst ≤ 4 Klicks. Zusammengehöriges mit `withPrevious` gruppieren |

Für Stufe **Ruhig**. Freie Bewegungen (`motion`, siehe CLAUDE.md) dort nur dezent: Hereinkommen mit `from`
(Versatz ≤ 120 px, Blur, Deckkraft), Kurve `smooth` oder `spring(0.2)`, Schleifen höchstens als ruhiges Schweben
(Amplitude ≤ 20 px, ≥ 2 s, `yoyo`). In den anderen Stufen gelten diese Grenzen nicht.

## Effekte

- **Signature: Licht-Verlauf.** Titel- und Kapitel-Folien bekommen den Mesh-Gradient aus `brand.signature.background`
  (Silbertöne, `animate: true`). Auf Inhaltsfolien ruhige Flächen (`brand.background`).
- Grain: 0.08–0.15. Vignette: 0.2–0.4. Letterbox nur für Bild-/Video-Momente.
- Licht-Sweep: 0.3–0.6, nur auf Titel- und Kapitelfolien – er ist ein Signature-Moment, kein Dauerzustand.
- Schweben (`float`): 0.3–0.7 mit wenigen Elementen mit `depth` (Hintergrund −2…−4, Karten +2…+5). Nie Text bewegen,
  der gelesen werden muss.
- Neigung (`tilt`): höchstens 15–25°, für Bild- und Geräte-Mockups, nicht für Text.
- Charts: eine Aussage pro Chart, Akzentfarbe für den wichtigsten Wert, Rest gedämpft (`brand.textMuted`).
- Kamerafahrt: Folien eines Kapitels nah beieinander, Kapitel weiter auseinander – die Entfernung erzählt die Struktur.
  Höchstens leichte Drehungen (≤ 10°). Light Leak nur an 1–2 Stellen pro Deck.
- Glas & Blur für Karten über Bildern – nie über einfarbigen Flächen.
- Farblooks pro Kapitel einheitlich halten.
- Deck-Intensität (`intensity`) standardmäßig 0.3.

## Nicht

- Kein Clipart, keine Stock-Ästhetik, keine Schlagschatten mit harter Kante.
- Keine Aufzählungen mit mehr als 4 Punkten.
- Keine Effekte ohne Grund. In Stufe **Ruhig** keine verspielten Animationen (Wackeln, Drehen, Hüpfen) –
  in den anderen Stufen ausdrücklich erlaubt.
