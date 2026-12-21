# Eigene Sprites

Lege PNG-Dateien in diesen Ordner und trage sie in `manifest.json` ein:

```json
{ "moosel": "moosel.png", "g0_0": { "file": "meine-larve.png", "flip": true } }
```

- Schlüssel = Art-ID (handgebaute Arten: `moosel`, `zuendel`, … – generierte: `g<Linie>_<Stufe>`,
  sichtbar in `src/data/species.ts` bzw. über `SPECIES_LIST`).
- `flip: true` spiegelt ein Sprite, das nach links blickt.
- Format: quadratischer Frame (empfohlen 48×48 oder 64×64), Blick nach **rechts**, transparenter
  Hintergrund. Zwei Frames nebeneinander (z. B. 128×64) ergeben eine Idle-Animation.
- Verwende nur Grafiken, die du selbst erstellt hast oder die frei lizenziert sind (z. B. CC0).
  Gerippte Sprites aus kommerziellen Spielen gehören nicht in dieses Projekt.
