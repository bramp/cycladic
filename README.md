# Cycladic Figurines Atlas (c. 3200–2000 BCE)

A static, GitHub Pages-ready interactive website exploring the typological evolution of Early Cycladic marble figurines, their Aegean island contexts, mineral pigment evidence, and modern artistic afterlives.

by Andrew Brampton ([bramp.net](https://bramp.net)) (c) 2026

[!["Buy Me A Coffee"](https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png)](https://www.buymeacoffee.com/bramp)

[![Test](https://github.com/bramp/cycladic/actions/workflows/test.yml/badge.svg)](https://github.com/bramp/cycladic/actions/workflows/test.yml)

---

Built with **vanilla HTML, CSS, and ES modules** using relative paths only (`./`), so it works cleanly both at a domain root and under a GitHub Pages subpath (e.g. `https://<user>.github.io/<repo>/`).

## Features

- **Shrinking Cycladic Head Hero:** Large Parian marble Cycladic head at the top of the page that smoothly shrinks into the sticky title banner as you scroll down (CSS scroll-driven animation with a JS fallback and reduced-motion support).
- **Unified Evolutionary Tree:** Interactive SVG branching family tree linking Late Neolithic precursors, **Early Cycladic I (EC I, Grotta-Pelos)**, **Early Cycladic II (EC II, Keros-Syros)** canonical Folded-Arm Figurines (FAFs) and special-form musicians, the **Kastri / Lefkandi I** transition horizon, and **Early Cycladic III (EC III, Phylakopi I & Ayia Irini)**. Hover or focus any node to highlight its lineage.
- **Specimen Full-Page Modal:**
  - Full-viewport native `<dialog>` modal with a sticky two-column gallery layout on desktop.
  - Media switcher featuring **32 self-hosted, open-licensed museum photographs** (CC0 / CC BY / CC BY-SA, biased toward The Met Open Access studio shots plus Wikimedia Commons variants), tightly cropped on a consistent neutral gallery backdrop, alongside procedural 3D rotatable marble studies, lazy-loaded `.glb` scans via `<model-viewer>`, museum iframe / external archive links, and self-hosted 2D archival plates.
  - **Original Mineral Pigment** toggle illustrating cinnabar ochre (`#B85A43`) and azurite blue (`#2C5E7A`) reconstruction hypotheses.
  - Metadata card showing provenance tier (`museum-direct`, `verified-cc-scan`, `placeholder/2D-only`), license, polycount target, source URL, and clickable island findspot links.
- **Side-by-Side Comparison:** Pin any figurine to the bottom dock, select a second node, and compare them in a modal with a dynamic centimeter scale ruler, synced pigment toggle, and 8-row anatomical/provenance table.
- **On-Page Atlas Sections (below the tree):**
  - **Geography & Islands:** Projected vector SVG map of the Cyclades & Aegean Sea built from Eurostat GISCO 1:1M coastlines (© EuroGeographics), with interactive island highlights synced to the 7 island cards (Syros, Paros, Naxos, Keros, Amorgos, Melos, and Phylakopi).
  - **Context & Meaning:** Burial contexts, Keros Special Deposits, mineral pigment evidence, scholarly debate, print/reference-only leads, and bibliography.
  - **Afterlives / Inspired By:** Clearly labeled non-archaeological post-Early Cycladic III gallery with filter tags (`Modernist Affinity`, `Contemporary/Critique`, `Fashion & Living Aegean Art`), pairing **6 self-hosted images** (5 open-license Public Domain / CC0 / CC BY-SA photographs + 1 painting used with artist permission) with rights-reserved reference plaques linking to museum/editorial sources for copyrighted works.

## Project Structure

```text
.
├── index.html                  # Static-generated site built from src/index.template.html + data/*.json
├── favicon.ico                 # Multi-res 16×16 & 32×32 legacy favicon
├── site.webmanifest            # Web app manifest (relative ./ paths)
├── src/
│   └── index.template.html     # HTML shell template for static generation
├── styles/
│   └── main.css                # Self-contained design system (#F7F5F0, #1C232B, #B85A43, #2C5E7A)
├── js/
│   ├── app.js                  # Entrypoint (hydrates pre-rendered HTML and wires interactive modules)
│   ├── data.js                 # Synchronous loader for embedded #atlas-data payload (zero runtime JSON fetches)
│   ├── dialog.js               # Native <dialog> animations, light-dismiss fallback & switch helper
│   ├── silhouettes.js          # Inline SVG silhouettes & 3D loft geometry for all 12 types
│   ├── tree.js                 # Tree hydration & dynamic SVG lineage connectors
│   ├── viewer.js               # Procedural 3D canvas, lazy <model-viewer>, iframe/archive & 2D plates
│   ├── drawer.js               # Full-page Specimen Modal controller
│   ├── compare.js              # Floating compare dock & relative-scale modal
│   └── context.js              # Hydration for Geography map/cards, Context & Meaning, and Afterlives filters
├── data/
│   ├── figurines.json          # Periods, 12 specimens, context essays, hubs & print-only leads
│   ├── islands.json            # 7 Cycladic islands/sites, GISCO 1:1M vector paths & context labels
│   └── inspirations.json       # Non-archaeological reception gallery & filters
├── assets/
│   ├── models/                 # Drop Draco-compressed .glb files here (see assets/models/README.md)
│   └── img/
│       ├── cycladic-head.svg   # Canonical Cycladic head brand mark & SVG favicon (subtle marble grain)
│       ├── favicon-32.svg      # Custom pixel-hinted 32×32 SVG favicon
│       ├── favicon-16.svg      # Custom pixel-hinted 16×16 SVG favicon
│       ├── favicon-32x32.png   # 32×32 transparent PNG favicon (from Chrome)
│       ├── favicon-16x16.png   # 16×16 transparent PNG favicon (from Chrome)
│       ├── apple-touch-icon.png# 180×180 opaque iOS touch icon
│       ├── icon-192.png        # 192×192 opaque manifest icon
│       ├── icon-512.png        # 512×512 opaque manifest icon
│       ├── photos/             # 38 tightly cropped photographs (32 museum figurines + 6 Afterlives)
│       └── plates/             # 12 self-hosted archival SVG 2D museum plates
├── scripts/
│   ├── build.mjs               # Zero-dependency static site generator (src/ + data/ -> index.html)
│   ├── build-map.mjs           # Builds Cyclades vector paths from Eurostat GISCO 1:1M GeoJSON
│   ├── build-icons.mjs         # Rebuilds PNGs, favicon.ico & preview sheet via Chrome + ImageMagick
│   ├── fetch-photos.mjs        # Two-stage pipeline: raw originals (.cache/photos-raw/) -> cropped WebP
│   ├── crop-editor.mjs         # Local interactive visual crop editor (saves scripts/photo-crops.json)
│   ├── photo-crops.json        # Manual normalized crop boxes ({ x, y, w, h }) for all 38 photos
│   └── test.mjs                # Zero-dependency static audit & headless Chrome E2E verifier
├── docs/
│   ├── research.md             # Chronological periods, typologies, 3D leads & reception
│   ├── design.md               # Visual design system, UI architecture & schemas
│   └── icon-preview-chrome.png # Multi-size icon preview sheet (light & dark strips)
└── prototype.html              # Original single-file prototype (kept for reference)
```

## Build & Run Locally

**No external npm dependencies or bundler are required.** There is no `package.json` or `npm install`—`index.html` is pre-rendered static HTML with **zero runtime JSON fetches**, and everything runs directly as standard browser ES modules.

After editing `src/index.template.html` or any file in `data/*.json`, rebuild `index.html`:

```bash
node scripts/build.mjs   # or: make build
```

Use `node scripts/build.mjs --check` to verify that `index.html` is up to date without modifying it.

Serve the repository over HTTP so ES module scripts load cleanly:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in your browser. (You can also use `npx serve .` or any static web server.)

## Running Tests

The repository includes a zero-dependency verification script at `scripts/test.mjs` (requires **Node.js 22+** for built-in `WebSocket` during browser tests).

### 1. Static audit (fast, no browser needed)

Validates JSON syntax, all cross-references across `data/*.json`, local `./assets/...` plate and photo existence, confirms `index.html` is up to date with `src/index.template.html` and `data/*.json` (with embedded `#atlas-data`), and ensures no root-absolute local asset paths (`/data/`, `/assets/`, `/styles/`, `/js/`) exist:

```bash
node scripts/test.mjs --static-only
```

### 2. Full verification (static audit + headless Chrome E2E)

Starts a temporary local server on `127.0.0.1`, tests both `/` and a simulated GitHub Pages subpath (`/cycladic-atlas/`), exercises the shrinking hero header, full-page Specimen Modal, media tabs, pigment toggle, Compare modal, vector map interactions, and Afterlives filters, and asserts zero runtime `/data/*.json` fetches, zero console errors, zero uncaught exceptions, and zero local HTTP 4xx/5xx responses:

```bash
node scripts/test.mjs
```

If Chrome or Chromium is installed in a non-standard location, pass it via `CHROME_PATH`:

```bash
CHROME_PATH="/path/to/chrome" node scripts/test.mjs
```

## Regenerating the Vector Map

The Cyclades & Aegean Sea vector map is generated from **Eurostat GISCO 1:1,000,000 coastlines** (`CNTR_RG_01M_2024_4326.geojson`, © EuroGeographics), cached locally in `.cache/gisco/` (gitignored), projected to `viewBox="0 0 600 450"`, and simplified with Douglas–Peucker into `data/islands.json`.

To regenerate the map paths and rebuild `index.html`:

```bash
make map   # runs: node scripts/build-map.mjs && node scripts/build.mjs
```

Once cached locally, pass `--offline` to skip downloading (`node scripts/build-map.mjs --offline`).

## Regenerating Icons

To rebuild `favicon.ico`, `assets/img/favicon-16x16.png`, `assets/img/favicon-32x32.png`, `assets/img/apple-touch-icon.png`, `assets/img/icon-192.png`, `assets/img/icon-512.png`, and `docs/icon-preview-chrome.png` from the SVG sources (requires **Node.js 22+**, **Chrome/Chromium**, and **ImageMagick** `magick`):

```bash
make icons
```

Or run `node scripts/build-icons.mjs` directly.

## Cropping & Optimizing Photos

Raw high-resolution source originals are cached locally in `.cache/photos-raw/` (gitignored), and optimized WebP assets are written to `assets/img/photos/` (32 museum figurine photographs + 6 Afterlives images — 5 open-license + 1 used with artist permission, all editable in the crop editor). Crop boxes live in [scripts/photo-crops.json](scripts/photo-crops.json).

### Visual Crop Editor (recommended)

```bash
node scripts/crop-editor.mjs   # or: make crop-editor
```

Open `http://127.0.0.1:4173/` to drag/resize the crop box over each original, preview the live Specimen Drawer and Tree Card framing, and click **Save & Optimize** (`⌘/Ctrl+S`) to update `scripts/photo-crops.json` and regenerate `assets/img/photos/<slug>.webp` immediately.

### Edit JSON Directly

Edit normalized `{ "x", "y", "w", "h" }` coordinates (values `0`–`1`) in `scripts/photo-crops.json`, then regenerate all optimized WebPs offline:

```bash
node scripts/fetch-photos.mjs --optimize-only   # or: make photos
```

## Adding 3D Models (`.glb`)

Place Draco-compressed `.glb` files (recommended **< 5–8 MB**) in `assets/models/` and add a `"type": "glb"` entry with a relative URL (`"./assets/models/<file>.glb"`) in `data/figurines.json`. `<model-viewer>` is lazy-loaded only when a user opens a `glb` tab. See [assets/models/README.md](assets/models/README.md) for the full entry schema and licensing guidelines.

## Deploying to GitHub Pages

The `.github/workflows/deploy.yml` workflow builds `index.html` with `node scripts/build.mjs` and deploys a static artifact (`index.html`, `styles/`, `js/`, `assets/`, `favicon.ico`, and `site.webmanifest` — no `data/` files are needed at runtime). Because all asset paths are relative (`./styles/...`, `./js/...`, `./assets/...`), the site works cleanly on both user pages and project subpaths without configuration.

## Research & Design Docs

- [Research Notes](docs/research.md) — Chronological periods, typologies, 3D model leads, provenance rules, and modern reception references.
- [Technical Design & Architecture](docs/design.md) — Aesthetic system, repository layout, UI features, and `figurines.json` schema.
