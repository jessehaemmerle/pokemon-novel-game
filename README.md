# Runlinge – Chroniken von Valmora

Ein eigenständiges 2.5D-Monster-Sammel-Abenteuer im Browser. Eigene Region, eigene Geschichte,
**über 600 Kreaturen („Runlinge")**. Welt, Figuren, Musik und 512 Kreaturen entstehen prozedural
im Code; 103 weitere Arten nutzen frei lizenzierte **CC0-Sprites** (siehe unten). Es werden keine
geschützten Marken, Figuren oder gerippten Sprites verwendet.

## Starten

```bash
npm install
npm run dev      # Entwicklungsserver (http://localhost:5173)
npm run build    # Produktions-Build nach dist/
npm test         # Unit-Tests (Kampflogik, Daten, Welt, Arten, Grafik-Dateien)
npm run bake     # Grafik-Dateien neu exportieren (nur nötig, wenn man die Zeichenroutinen ändert; Dev-Server muss laufen)
```

## Was drin ist

| Wunsch | Umsetzung |
| --- | --- |
| 2.5D | 3D-Kachelwelt (Three.js) mit Pixel-Sprites als Billboards im „HD-2D"-Stil: pixelscharfe Figuren vor weich gefilterten, höher aufgelösten Umgebungstexturen (wie in der 64-Bit-Ära), Sonnenlicht mit Echtzeit-Schatten, warme Lichtquellen, Bloom, Tiefenunschärfe, Lichtschein, glänzendes Wasser, Wind im Gras, Schwebeteilchen. Im Menü lässt sich „Grafik: niedrig" wählen (oder `?q=low`) |
| Wesen aus verschiedenen Regionen | Jede Art hat eine Herkunft (Valmora, Skjorn, Azhar, Mirako, Brennmark, „Jenseits des Risses") – die Risse sind der Kern der Geschichte. Dazu Regionalformen |
| Freilaufende Wesen | Runlinge laufen sichtbar durch die Welt: scheu, ruhig, neugierig oder aggressiv; Alpha-Exemplare; hohes Gras und Schleichen verbergen dich |
| Attacken, die mit der Welt interagieren | Kämpfe finden direkt in der Oberwelt statt. Feuer brennt Wiesen nieder (bleibt verbrannt), Wasser hinterlässt Pfützen (Blitz ×1,5), Frost macht Glatteis, Flora überwuchert, Erde hinterlässt Geröll; Bäume fangen Feuer oder werfen Beeren ab, Felsen zerbersten |
| Lineare Story + Nebenmissionen | 5 Kapitel (Erlenhain → Moosgrund → Talfurt → Glutkamm → Frostkuppe/Sternwarte) und 5 Nebenaufgaben |
| Zielwurf über die Schulter | `F` schwenkt die Kamera hinter die Schulter; frei zielen, Kraft aufladen, Flugbahn-Vorschau. Rückentreffer und Volltreffer erhöhen die Bund-Chance; im Kampf weicht das Ziel aus |
| Originale Sprites im 32-Bit-Look | Eigene Pixelart-Engine (Farbrampen, Dithering, Konturen): 32 handgebaute Arten + Generator mit 12 Bauplänen für ~480 weitere, per Test als paarweise verschieden geprüft |

## Steuerung

| Taste | Aktion |
| --- | --- |
| `WASD` / Pfeile | laufen · im Zielmodus zielen |
| `Umschalt` | schleichen (Wesen bemerken dich später) · im Zielmodus feiner zielen |
| `E` / `Enter` | sprechen, bestätigen |
| `F` | Zielwurf beginnen |
| `Leertaste` (halten/loslassen) | Wurfkraft aufladen / werfen |
| `R` | Wurfobjekt wechseln (Siegelsteine ↔ Gefährte; Gefährte werfen startet einen Kampf) |
| `Tab` / `M` | Menü (Team, Lager, Beutel, Bestiarium, Aufgaben, Speichern) |
| `Esc` / `X` | zurück |

Auf Touch-Geräten erscheinen ein Steuerkreuz und Knöpfe. Gespeichert wird an Brunnen/Rastfeuern
und im Menü (localStorage).

## Grafik-Assets

Alle Grafiken liegen als fertige PNG-Dateien im Repo und werden beim Start nur geladen –
zur Laufzeit wird nichts gezeichnet:

```
public/assets/manifest.json     Verzeichnis aller Dateien
public/assets/creatures.png     Atlas der 512 eigenen Runlinge (je 2 Frames, 64er-Zellen)
public/assets/humans/*.png      Figuren (3 Schritte × 4 Blickrichtungen)
public/assets/world/*.png       Bodenkacheln, Wasser, Fels, Hauswände, Dächer
public/assets/props/*.png       Bäume, Büsche, Felsen, Gras, Kristalle …
public/assets/objects/*.png     Brunnen, Rastfeuer, Risse, Marktstand
public/assets/fx/*.png          Partikel, Schatten, Sprechblasen, Siegelsteine
public/sprites/cc0/*.png        CC0-Sprites (siehe unten)
```

Die Dateien lassen sich direkt mit einem Grafikprogramm bearbeiten oder ersetzen. Die
Zeichenroutinen unter `src/gfx/` (creatures, creaturegen, humans, textures) sind nur noch
das Werkzeug, mit dem diese Dateien einmalig erzeugt wurden (`npm run bake`).
Weiterhin berechnet werden Geländeform, Beleuchtung und die Minikarte.

## CC0-Sprites

103 Arten (IDs `cc_*`, definiert in `src/data/cc0.ts`) verwenden Monster-Kacheln aus dem kuratierten
CC0-Export des Open-Source-Projekts *Dungeon Crawl Stone Soup* (`crawl/tiles`, Release Nov-2015).
Quelle, Lizenz und Dateiliste: [`public/sprites/cc0/LICENSE.md`](public/sprites/cc0/LICENSE.md).
Fehlt eine PNG-Datei, erscheint ein Platzhalter.

## Eigene Sprites einbinden

Der Sprite eines jeden Runlings lässt sich durch eine PNG-Datei ersetzen – ohne Codeänderung.
Siehe [`public/sprites/README.md`](public/sprites/README.md). Bitte nur Grafiken verwenden, die du
selbst erstellt hast oder deren Lizenz das erlaubt (z. B. CC0).

## Aufbau

```
src/gfx/       Pixelart-Engine, handgebaute Kreaturen, Kreaturen-Generator, Figuren, Texturen
src/data/      Elemente, Attacken, Arten (+ Generator), Items, Geschichte & Quests
src/world/     Weltgenerator (Valmora), 3D-Darstellung, Oberwelt-Logik, Zielwurf
src/battle/    Kampflogik (rein, getestet), Kampfszene, Attacken-Animationen, Effekte, Bund-Sequenz
src/ui/        Dialoge, Menüs, HUD
src/core/      Eingabe, Zufall/Rauschen, prozedurale Musik und Klänge
tests/         Vitest: Kampf, Daten, Welt-Erreichbarkeit, 500+ Arten
tools/         Vorschau-Seiten und Playwright-Szenarien (Durchspiel-Tests)
```
