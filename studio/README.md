# Studio

Deine Sammlung aller Präsentationen – und die Werkstatt, in der Claude sie für dich baut.
Umbau-Plan: [UMBAU.md](UMBAU.md) · Gestaltung: [STYLE.md](STYLE.md) · Gesamtplan (Editor-Teil überholt): [PLAN.md](PLAN.md)

## Was Studio jetzt ist

- **Claude baut.** Du sagst Claude Code, was für eine Präsentation du brauchst („/deck Referat über …“), und Claude schreibt sie,
  sieht sie sich selbst als Bilder an und prüft sie automatisch (Text zu groß, zu klein, überlappt, zu wenig Kontrast).
- **Du siehst an, merkst an und präsentierst.** Verschieben oder Texte tippen gibt es nicht mehr – das ist Claudes Aufgabe.
  Wenn dir etwas nicht gefällt, setzt du eine Anmerkung, und Claude ändert es.
- Alles liegt in diesem Repo. Jede Präsentation ist ein Ordner in `decks/<name>/`.

## Ansehen (iPad, iPhone, Rechner)

- **Gehostet (dein Hauptweg):** die Vercel-Adresse öffnen, Passwort eingeben. In Safari über Teilen → **Zum Home-Bildschirm**
  wird Studio eine Vollbild-App. Noch nicht eingerichtet? Siehe „Noch offen: Vercel einrichten“.
- **Am Rechner:** einmalig [Node.js](https://nodejs.org) (Version 22 oder neuer) installieren, dann im Ordner `studio`:

  ```bash
  npm install      # nur beim ersten Mal und nach Updates
  npm run dev      # öffnet http://localhost:5173
  ```

- Auf der Startseite („Sammlung“) liegen die Decks nach Art sortiert (Schule/Uni, Kunden, Portfolio, Archiv, Demo). Oben kannst du
  suchen; eine Zahl am Deck zeigt offene Anmerkungen.
- Im Deck: Folie groß, unten die Folienleiste, mit Tippen oder Pfeilen durch die Schritte (Einblendungen) klicken.

## Anmerken

1. Im Deck auf **Anmerken** tippen.
2. Ein Element antippen (es wird hervorgehoben) – oder eine leere Stelle antippen, dann setzt du einen Pin.
   Für die ganze Folie oder das ganze Deck gibt es je einen Knopf für eine Notiz.
3. Schreib kurz, was du anders willst („Titel kleiner“, „hier fehlt ein Bild“) und speichere.
4. Unter **Anmerkungen** siehst du alle: offen und erledigt, mit Claudes Antwort. Du kannst Anmerkungen löschen oder wieder öffnen.

Eine Anmerkung wird gespeichert, sobald du sie ablegst – am Rechner direkt in `decks/<name>/annotations.json`, gehostet als
Commit im Repo (nur diese Datei und die Probe-Zeiten schreibt die App, nie die Präsentation selbst).

## Anmerkungen abarbeiten lassen

Sag Claude Code im Ordner dieses Repos einfach:

- „Arbeite die Anmerkungen ab.“ – alle Decks
- „Arbeite die Anmerkungen von <deck> ab.“ – nur ein Deck

Claude holt zuerst die neuesten Stände (`git pull`), liest deine Anmerkungen, sieht sich die markierten Stellen an, ändert, prüft
und hakt jede Anmerkung mit einer kurzen Antwort ab („Titel kleiner gesetzt.“). Was unklar ist, bleibt offen und Claude fragt dich.
Deine Anmerkungen selbst ändert oder löscht Claude nie. Sind die Änderungen committet und gehostet ausgeliefert, siehst du sie
nach spätestens 15 Sekunden (neue Deck-Komponenten erst nach dem nächsten Vercel-Build).

## Präsentieren

| Wo | Taste | Aktion |
|---|---|---|
| Präsentation | → ␣ ⏎ Bild↓ / Klick / Tippen | Weiter |
| Präsentation | ← Bild↑ / Rechtsklick | Zurück |
| Präsentation | B oder . | Schwarzbild |
| Präsentation | F / Esc | Vollbild umschalten / Beenden |
| Präsentation | R | Referentenansicht in eigenem Fenster öffnen |
| Referentenansicht | → ← ␣ / B | Publikum steuern / Schwarzbild |

(Überall, wo es ⌘ heißt, ist unter Windows **Strg** gemeint.)

Im Deck gibt es oben **Präsentieren**, **Referent** (Notizen, Uhr, Handy-Fernbedienung) und **Proben** (misst die Zeit pro Folie,
gespeichert in `decks/<deck>/rehearsal.json`, beim nächsten Mal erscheint die letzte Probe zum Vergleich).

Mit Referentenansicht und Handy-Fernbedienung am Rechner:

1. `npm run dev:remote` statt `npm run dev` – dann erreicht dein Handy den Rechner im selben WLAN.
2. Im Deck **Referent** öffnen (oder im Präsentationsmodus **R** drücken).
3. „Publikum öffnen“ – das Fenster auf den Beamer ziehen und einmal hineinklicken (Vollbild).
4. „Handy“ zeigt einen QR-Code für die Fernbedienung.

Die Fernbedienung über WLAN gibt es nur am Rechner, nicht in der gehosteten Version. Am einzelnen iPad ist die Referentenansicht
(Notizen, Uhr, Publikum) noch unhandlich.

## Teilen und Exportieren (am Rechner)

Das lässt du am besten Claude erledigen („Mach daraus ein PDF“) – oder selbst im Terminal im Ordner `studio`:

```bash
npm run pdf -- <deck>            # PDF nach exports/<deck>.pdf (eine Seite pro Folie; --steps = eine Seite pro Klick)
npm run pptx -- <deck>           # PowerPoint nach exports/<deck>.pptx
npm run publish -- <deck>        # Web-Player nach published/<deck>/ (mit Animationen); --preview zum Ansehen
```

- **PowerPoint:** Texte, Bilder, Formen, Videos und Notizen bleiben bearbeitbar; Licht-Verlauf, Korn, Icons, Charts und Lottie sind
  eingebettete Bilder. Animationen und Übergänge fehlen (Grenze des Formats). Für die Schriften *Bricolage Grotesque* und *DM Sans*
  installieren (Google Fonts), falls das Deck das Brand-Kit nutzt.
- **Web-Player:** den Ordner `published/<deck>/` auf [Netlify Drop](https://app.netlify.com/drop) ziehen – fertig ist der Link.
  Ein Link auf eine bestimmte Folie: `…/index.html#<folien-id>`. In der Deck-Ansicht am Rechner gibt es dafür auch das Menü **Teilen**.
- `exports/`, `published/` und `shots/` sind nicht im Git.

## Wo liegt was?

- `decks/<name>/deck.json` – eine Präsentation; daneben `annotations.json` (deine Anmerkungen), `rehearsal.json` (Proben),
  `assets/` (Medien, eingebettete HTML-Seiten) und ggf. `components/` (Spezialbausteine nur für dieses Deck)
- `brand/` – das Brand-Kit (Silbergelatine, Schriften, Logo) – eine Vorlage von mehreren
- `templates/` – Themes, Layouts, Bausteine, Deck-Vorlagen, Paletten (Erweitern: [EXTENDING.md](EXTENDING.md))
- `custom/` – eigene Komponenten für alle Decks
- Regeln für Claude: [CLAUDE.md](CLAUDE.md)

## Noch offen: Vercel einrichten (einmalig, mit dir)

Damit Studio auf iPad und iPhone ohne Rechner läuft. Der Code ist fertig; es fehlt die Einrichtung:

- [ ] **Stand auf `main` bringen:** Der Umbau liegt noch auf einem eigenen Branch. Pull Request öffnen und mergen – Vercel liefert
      standardmäßig `main` aus.
- [ ] **GitHub-Schlüssel anlegen:** [github.com/settings/personal-access-tokens/new](https://github.com/settings/personal-access-tokens/new)
      → *Fine-grained token*, Repository access → *Only select repositories* → dieses Repo, Permissions → *Contents: Read and write*,
      Ablauf z. B. 1 Jahr. Kopieren – er kommt gleich zu Vercel, nicht aufs Gerät.
- [ ] **Vercel:** auf [vercel.com/new](https://vercel.com/new) mit GitHub anmelden und dieses Repo importieren. **Root Directory** auf
      `studio` stellen. Unter *Environment Variables* zwei Einträge anlegen:
      - `GITHUB_TOKEN` = der Schlüssel von oben
      - `STUDIO_PASSWORD` = ein Passwort deiner Wahl
      Dann **Deploy**. Alles Weitere steht in `studio/vercel.json`. (Optional: `STUDIO_BRANCH`, `STUDIO_REPO`, falls Vercel sie nicht selbst kennt.)
- [ ] **iPhone/iPad:** Vercel-Adresse öffnen, Passwort eingeben, in Safari **Zum Home-Bildschirm**.
- [ ] **Am echten Gerät testen:** Deck öffnen, durchklicken, eine Anmerkung setzen, präsentieren; danach am Rechner `git pull` und
      prüfen, dass die Anmerkung als Commit angekommen ist. Was hakt, sagst du Claude.

Gut zu wissen:
- Der GitHub-Schlüssel liegt nur bei Vercel, nie auf dem Gerät. Das Gerät bleibt 180 Tage angemeldet. **Passwort ändern** (in Vercel,
  danach *Redeploy*) meldet alle Geräte ab – z. B. wenn ein Gerät verloren geht.
- Die Vercel-Adresse ist öffentlich, zeigt ohne Passwort aber nichts aus dem Repo. Die Funktion darf nur Dateien in `studio/` auf dem
  eigenen Branch lesen und nur Anmerkungen und Probe-Zeiten schreiben.
- Was Claude pusht, erscheint nach spätestens 15 Sekunden. Neue Deck-Komponenten (Spezial-Code) brauchen einen neuen Vercel-Build.
- Noch nicht an echter Vercel-/GitHub-Umgebung und echten iOS-Geräten getestet – der erste Test dort ist der wichtigste.
