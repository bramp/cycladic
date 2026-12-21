# 3D Model Assets (`.glb`)

Drop Draco-compressed, web-optimized `.glb` scans into this folder (recommended target: **< 5–8 MB** per model, decimated for fast mobile loading on GitHub Pages).

## Fetching & Optimizing Open-Licensed Models

Use [scripts/fetch-models.mjs](../../scripts/fetch-models.mjs) (mirrors the two-stage `fetch-photos.mjs` pipeline) to download verified **CC0 / CC BY / CC BY-SA** scans from the Sketchfab Download API into `.cache/models-raw/` (gitignored), compress them with Draco + WebP textures via `@gltf-transform/cli` into `assets/models/`, wire them into `data/figurines.json`, and rebuild `dist/`:

1. Create a free API token at [sketchfab.com/settings/password](https://sketchfab.com/settings/password).
2. Run:

```bash
SKETCHFAB_TOKEN=<your-token> make models   # runs: node scripts/fetch-models.mjs --sync
```

Useful flags:

- `node scripts/fetch-models.mjs --help` — list the curated open-licensed model catalog and options.
- `node scripts/fetch-models.mjs --optimize-only` — re-optimize already cached originals from `.cache/models-raw/` offline.
- `node scripts/fetch-models.mjs --no-optimize` — copy raw `.glb` files without running `@gltf-transform/cli`.
- `node scripts/fetch-models.mjs --force` — re-download all models.
- `node scripts/fetch-models.mjs --sync` — wire any existing `assets/models/*.glb` files into `data/figurines.json` and rebuild `dist/`.

## Wiring a `.glb` Manually

Add a `glb` entry to a figurine's `media` array using a **relative path** (so GitHub Pages subpath hosting works) and set `downloadUrl`:

```json
{
  "type": "glb",
  "label": "3D Scan — Mia",
  "url": "./assets/models/spedos-mia.glb",
  "credit": "Minneapolis Institute of Art (Sketchfab)",
  "license": "CC0 1.0",
  "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
  "sourceUrl": "https://sketchfab.com/3d-models/cycladic-female-figure-c-2500-2400-bce-fa5d09f1dc934f5cb472ec19d16ff18f",
  "caption": "Cycladic Female Figure, c. 2500–2400 BCE — 3D scan from the Minneapolis Institute of Art."
}
```

## Licensing Guidelines

- Prefer **`CC0`**, **`CC BY`**, or **`CC BY-SA`** models in `assets/models/`.
- **`CC BY-NC-SA`** official museum scans (such as The British Museum Plastiras scan) are included for non-commercial educational use with attribution and linkback. Other **`CC BY-NC`** print leads (e.g., Thingiverse STLs) remain in the **Print / Reference Only** metadata section.

The viewer lazy-loads `<model-viewer>` only when a user opens a `glb` media tab, so pages without local `.glb` files incur zero extra bundle weight or console errors.
