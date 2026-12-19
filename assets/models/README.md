# 3D Model Assets (`.glb`)

Drop Draco-compressed, web-optimized `.glb` scans into this folder (recommended target: **< 5–8 MB** per model, decimated for fast mobile loading on GitHub Pages).

## Wiring a `.glb` into `data/figurines.json`

Add a `glb` entry to a figurine's `media` array using a **relative path** (so GitHub Pages subpath hosting works) and set `downloadUrl`:

```json
{
  "type": "glb",
  "label": "Photogrammetry Scan (Decimated)",
  "url": "./assets/models/spedos-01.glb",
  "license": "CC-BY 4.0",
  "polycount": "~48k tris (Draco)",
  "sourceUrl": "https://sketchfab.com/cycladic_museum",
  "verified": true,
  "caption": "Optional archival credit and decimation notes."
}
```

## Licensing & Provenance Tiers

- **`museum-direct`**: Official museum scan or verified institutional 3D archive entry.
- **`verified-cc-scan`**: Community/research scan with a clearly documented Creative Commons license (`CC0` or `CC-BY`).
- **`placeholder/2D-only`**: Entries with thin 3D availability (such as `Louros`, `Chalandriani`, and `EC III` types); the atlas falls back cleanly to the procedural 3D canvas and archival 2D plates in `../img/plates/`.
- **`CC BY-NC` leads** (e.g., Thingiverse print STLs) belong in the **Print / Reference Only** metadata section rather than unrestricted `.glb` redistribution.

The viewer lazy-loads `<model-viewer>` only when a user opens a `glb` media tab, so pages without local `.glb` files incur zero extra bundle weight or console errors.
