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
├── index.html                          # Tree + Era headers + Drawer + Compare dock
├── docs/
│   ├── research.md                     # Chronology, typologies, 3D leads & reception research
│   └── design.md                       # This file (technical design & architecture)
├── data/
│   ├── figurines.json
│   ├── islands.json
│   └── inspirations.json
└── assets/
    ├── models/                         # Compressed .glb files (lazy-loaded, <5–8 MB Draco)
    └── img/                            # 2D plates, pigment mockups, mood-wall art
```

---

## 3. Core UI Features

- **Unified Main View:** Interactive SVG branching evolutionary family tree merged directly with EC I, EC II, Kastri transition, and EC III era headers and narratives.
- **Specimen Drawer:**
  - Media switcher strip supporting multiple items per figurine (`glb` via `<model-viewer>`, `iframe` museum embeds, and `image` 2D plates).
  - Procedural/canvas fallback + **Original Mineral Pigment Reconstruction** toggle (cinnabar red & azurite blue).
  - Metadata card (`license`, `provenanceTier`, `sourceUrl`, `polycount`, `verified`).
  - **Contextual Compare Mode:** "Compare with another..." button pins the figurine to a bottom dock; clicking a second figurine opens a side-by-side modal with relative centimeter scaling and anatomical trait table.
- **Context Drawers/Tabs (kept off the main tree):**
  - *Geography & Islands* (`Naxos`, `Paros`, `Keros`, `Syros`, `Melos`, `Amorgos`, `Phylakopi`)
  - *Context & Meaning* (burials, Keros deposits, pigment traces, scholarly debate)
  - *Afterlives / Inspired By* (separate post-EC III non-archaeological gallery with explicit filter sub-tags: Modernist Affinity, Contemporary & Institutional Dialogue, and Fashion/Ceramics/Living Aegean Art)

---

## 4. Data Pipeline & `figurines.json` Schema

### 3D Asset & Provenance Rules
- Separate `viewerUrl` (iframe/360° fallback) from `downloadUrl` (self-hosted `.glb`).
- Tag every entry with `provenanceTier`: `museum-direct`, `verified-cc-scan`, or `placeholder/2D-only`.
- Use 2D museum plates or procedural fallbacks where 3D coverage is thin (notably **Louros**, **Chalandriani**, and **EC III**).
- Place **CC BY-NC** entries in a "Print/Reference Only" tier rather than unrestricted reuse.

### Starter `figurines.json` Entry Schema
```json
{
  "id": "spedos-faf",
  "name": "Spedos Variety (Folded-Arm Figurine)",
  "period": "EC II (Keros-Syros, c. 2800–2300 BCE)",
  "parentIds": ["louros-type"],
  "heightCmRange": [15, 150],
  "provenanceTier": "museum-direct",
  "media": [
    {
      "type": "glb",
      "label": "Photogrammetry Scan (Decimated)",
      "url": "assets/models/spedos-01.glb",
      "license": "CC-BY",
      "verified": true
    },
    {
      "type": "iframe",
      "label": "Museum 360° View",
      "url": "https://cycladic.gr/en/experience-category/objects360-en/",
      "license": "Embed Only",
      "verified": true
    },
    {
      "type": "image",
      "label": "Pigment Reconstruction Plate",
      "url": "assets/img/spedos-pigment.jpg",
      "caption": "Cinnabar/ochre & azurite hypothesis"
    }
  ]
}
```
