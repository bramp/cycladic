# Cycladic Figurines Atlas — Technical Design & Architecture

Technical design, visual system, and repository architecture for the **Cycladic Figurines Atlas** static website on GitHub Pages. For historical periods, figurine typologies, 3D model leads, and modern reception research, see [`docs/research.md`](research.md).

---

## 1. Aesthetic & Design System

- **Palette:**
  - Warm Parian marble off-white (`#F7F5F0`) background
  - Deep Aegean slate text (`#1C232B`)
  - Cinnabar ochre (`#B85A43`) and azurite blue (`#2C5E7A`) accents
- **Typography:**
  - High-contrast serif for headings and eras
  - Wide-tracked geometric sans-serif for dates, catalog numbers, and UI labels

---

## 2. Repository Structure

```text
/
├── package.json                        # Single dev dependency (esbuild) & build/test scripts
├── package-lock.json
├── src/index.template.html             # HTML shell template for static generation
├── styles/main.css                     # Self-contained design system
├── js/                                 # ES module source (bundled, minified & hashed into dist/)
├── dist/                               # Generated static site (gitignored): index.html, main-<hash>.css, app-<hash>.js, assets/
├── scripts/                            # build.mjs, build-map.mjs, build-icons.mjs, fetch-models.mjs, fetch-photos.mjs, test.mjs
├── docs/
│   ├── research.md                     # Chronology, typologies, 3D leads & reception research
│   └── design.md                       # This file (technical design & architecture)
├── data/
│   ├── figurines.json
│   ├── islands.json
│   └── inspirations.json
└── assets/
    ├── models/                         # 9 Draco + WebP optimized .glb scans (lazy-loaded)
    └── img/                            # Brand/favicon SVGs & PNGs + 38 cropped WebP photographs
```

---

## 3. Core UI Features

- **Unified Main View:** Interactive SVG branching evolutionary family tree merged directly with Early Cycladic I, II, Kastri transition, and Early Cycladic III era headers and narratives, pre-rendered at build time.
- **Inset Specimen Modal (`<dialog>`):**
  - Media switcher strip supporting museum photographs (`photo`) and lazy-loaded `.glb` scans via `<model-viewer>`, with `‹ Prev` / `Next ›` buttons and keyboard arrow navigation.
  - Consistent **Media → Description → Source/Copyright** bar directly below each photo and 3D model (attribution, license badge, and `Source ↗` link).
  - Inline clickable island findspot links jumping directly to the matching island card.
- **Side-by-Side Comparison Modal (`<dialog>`):** "Compare with another..." pins the figurine to a bottom dock; selecting a second node (or switching/swapping via the dropdown pickers and `⇄` button) opens a side-by-side modal with dynamic centimeter scaling, mineral pigment toggle, and 7-row anatomical table.
- **On-Page Context Sections (below the tree):**
  - *Geography & Islands* (Eurostat GISCO 1:1M vector SVG map synced to 7 cards: `Naxos`, `Paros`, `Keros`, `Syros`, `Melos`, `Amorgos`, `Phylakopi`)
  - *Context & Meaning* (burials, Keros deposits, pigment traces, scholarly debate, print/reference-only leads, bibliography, and Additional 3D & Museum Resources)
  - *Afterlives / Inspired By* (separate post-Early Cycladic III non-archaeological gallery with explicit filter sub-tags: Modernist Affinity, Contemporary & Critique, and Fashion & Living Aegean Art)

---

## 4. Build Pipeline & `figurines.json` Schema

### Static Build & Cache Busting
- `node scripts/build.mjs` compiles `src/index.template.html` + `data/*.json` into pre-rendered HTML with a slim embedded `<script id="atlas-data" type="application/json">` payload (zero runtime `/data/*.json` fetches).
- `esbuild` bundles and minifies `js/app.js` and `styles/main.css` into content-hashed outputs (`dist/app-<hash>.js` and `dist/main-<hash>.css`), injecting relative `./` references into `dist/index.html` and copying `favicon.ico`, `site.webmanifest`, and `assets/` into `dist/`.
- Serve locally with `python3 -m http.server 8000 -d dist`.

### 3D Asset & Provenance Rules
- Prefer **`CC0`**, **`CC BY`**, or **`CC BY-SA`** models in `assets/models/` (with `CC BY-NC-SA` official museum scans such as The British Museum Plastiras scan included for non-commercial educational use).
- Keep other **CC BY-NC** print leads in the **Print / Reference Only** metadata section rather than `assets/models/`.
- Use relative `./` paths for all local media so GitHub Pages subpath hosting works seamlessly.

### Example `figurines.json` Media Entries
```json
{
  "id": "spedos",
  "name": "Spedos",
  "period": "Early Cycladic II (Keros-Syros, c. 2600–2400 BCE)",
  "parentIds": ["kapsala"],
  "heightCmRange": [15, 150],
  "media": [
    {
      "type": "photo",
      "label": "Photo · Met (Bastis)",
      "url": "./assets/img/photos/spedos-met-68.webp",
      "specimenTitle": "Marble female figure, Bastis Master (EC II, 2600–2400 BCE)",
      "museum": "The Metropolitan Museum of Art",
      "accession": "68.148",
      "photographer": "Gift of Christos G. Bastis, 1968",
      "license": "CC0 1.0",
      "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
      "sourceUrl": "https://www.metmuseum.org/art/collection/search/255275",
      "caption": "Monumental Spedos-variety figure attributed to the Bastis Master, H. 62.8 cm (The Met, 68.148)."
    },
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
  ]
}
```
