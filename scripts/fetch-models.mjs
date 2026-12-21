/* Two-stage open-license 3D model (.glb) pipeline via Sketchfab Download API:
 *
 *   Stage 1 (Fetch originals)  -> .cache/models-raw/<slug>.glb  (gitignored)
 *   Stage 2 (Optimize)         -> assets/models/<slug>.glb      (committed)
 *
 * Requires Node.js 22+ and a free Sketchfab API token in SKETCHFAB_TOKEN:
 *   https://sketchfab.com/settings/password
 *
 * Optional optimization uses `@gltf-transform/cli` via npx (Draco + WebP 1024px textures);
 * if unavailable, raw .glb files are copied directly with a warning.
 *
 * Usage:
 *   SKETCHFAB_TOKEN=... node scripts/fetch-models.mjs --sync   # fetch missing, optimize, wire data/figurines.json & build
 *   node scripts/fetch-models.mjs --optimize-only              # re-optimize from .cache/models-raw/ offline
 *   node scripts/fetch-models.mjs --no-optimize                # skip Draco/WebP optimization and copy raw .glb
 *   node scripts/fetch-models.mjs --force                      # re-download all originals
 *   node scripts/fetch-models.mjs --sync                       # sync existing assets/models/*.glb into data/figurines.json
 *   node scripts/fetch-models.mjs --help                       # show this usage summary
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { renderSiteHTML } from './build.mjs';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const RAW_DIR = path.join(ROOT, '.cache', 'models-raw');
export const OUT_DIR = path.join(ROOT, 'assets', 'models');
export const META_CACHE = path.join(RAW_DIR, 'metadata.json');
const FIGURINES_PATH = path.join(ROOT, 'data', 'figurines.json');
const INDEX_PATH = path.join(ROOT, 'index.html');

const MAX_MODEL_BYTES = 8 * 1024 * 1024;
const TOKEN = process.env.SKETCHFAB_TOKEN || '';

const args = new Set(process.argv.slice(2));
const HELP = args.has('--help') || args.has('-h');
const OPTIMIZE_ONLY = args.has('--optimize-only');
const NO_OPTIMIZE = args.has('--no-optimize');
const FORCE_FETCH = args.has('--force');
const SYNC = args.has('--sync');

// Verified open-licensed Sketchfab models (CC0 / CC BY / CC BY-SA / CC BY-NC-SA for non-commercial educational use).
export const MODELS = [
  {
    slug: 'violin-badisches',
    figurineId: 'violin',
    uid: '4e860db0355b4c1ea571730d13a16c6d',
    label: '3D Scan — Badisches Landesmuseum (CC BY-SA)',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    credit: 'Badisches Landesmuseum Karlsruhe, acc. 65/48 (Sketchfab)',
    sourceUrl: 'https://sketchfab.com/3d-models/violinidol-4e860db0355b4c1ea571730d13a16c6d',
    caption: 'Violinidol (Early Cycladic I, c. 3000–2700 BCE), Badisches Landesmuseum Karlsruhe, acc. 65/48.',
  },
  {
    slug: 'plastiras-bm',
    figurineId: 'plastiras',
    uid: '948a37048c3548e29f3ac0a807813418',
    label: '3D Scan — British Museum (CC BY-NC-SA)',
    license: 'CC BY-NC-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    credit: 'The British Museum (Sketchfab)',
    sourceUrl: 'https://sketchfab.com/3d-models/cycladic-figurine-948a37048c3548e29f3ac0a807813418',
    caption: 'Marble figure of a woman (Plastiras type) — 3D scan from The British Museum.',
  },
  {
    slug: 'spedos-badisches',
    figurineId: 'spedos',
    uid: '76b13c6f568c478aa8320d10f3ad2e45',
    label: '3D Scan — Fitzwilliam Master (CC BY-SA)',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    credit: 'Badisches Landesmuseum Karlsruhe, acc. B 840 (Sketchfab)',
    sourceUrl: 'https://sketchfab.com/3d-models/kykladenidol-76b13c6f568c478aa8320d10f3ad2e45',
    caption: 'Kykladenidol, Fitzwilliam Master (Spedos variety, Early Cycladic II, c. 2700–2400/2300 BCE), Paros, H. 17 cm — Badisches Landesmuseum Karlsruhe, acc. B 840.',
  },
  {
    slug: 'harpist-badisches',
    figurineId: 'harpist',
    uid: 'cfc22da68c1240ff990185914628727d',
    label: '3D Scan — Badisches Landesmuseum (CC BY-SA)',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    credit: 'Badisches Landesmuseum Karlsruhe, acc. B 863 (Sketchfab)',
    sourceUrl: 'https://sketchfab.com/3d-models/sitzender-harfenspieler-cfc22da68c1240ff990185914628727d',
    caption: 'Sitzender Harfenspieler (Early Cycladic II, c. 2700–2300 BCE), Santorini — Badisches Landesmuseum Karlsruhe, acc. B 863.',
  },
  {
    slug: 'spedos-mia',
    figurineId: 'spedos',
    uid: 'fa5d09f1dc934f5cb472ec19d16ff18f',
    label: '3D Scan — Mia (CC0)',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    credit: 'Minneapolis Institute of Art (Sketchfab)',
    sourceUrl: 'https://sketchfab.com/3d-models/cycladic-female-figure-c-2500-2400-bce-fa5d09f1dc934f5cb472ec19d16ff18f',
    caption: 'Cycladic Female Figure, c. 2500–2400 BCE — 3D scan from the Minneapolis Institute of Art.',
  },
  {
    slug: 'spedos-msu-broad',
    figurineId: 'spedos',
    uid: 'ae7c3a123f6c4bd4936e48c093d2ee02',
    label: '3D Scan — MSU Broad (CC BY)',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    credit: 'MSU Broad Art Museum, acc. 67.6 (Sketchfab)',
    sourceUrl: 'https://sketchfab.com/3d-models/cycladic-figure-ae7c3a123f6c4bd4936e48c093d2ee02',
    caption: 'Cycladic Figure, Permanent Collection (acc. 67.6), MSU Broad Art Museum.',
  },
  {
    slug: 'spedos-head-usf',
    figurineId: 'spedos',
    uid: '7e6fefdbf5c1458dac201de491b9ac93',
    label: '3D Scan — Head, USF (CC BY)',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    credit: 'USF Institute for Digital Exploration (Sketchfab)',
    sourceUrl: 'https://sketchfab.com/3d-models/cycladic-head-7e6fefdbf5c1458dac201de491b9ac93',
    caption: 'Cycladic marble head (Spedos variety) — 3D scan by USF Institute for Digital Exploration.',
  },
  {
    slug: 'violin-pelos',
    figurineId: 'violin',
    uid: '0e1ca0f403d74648ae97b726214c63b6',
    label: '3D Scan — Violin Type (CC BY-SA)',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    credit: 'Kyriaki Lymperopoulou (Sketchfab)',
    sourceUrl: 'https://sketchfab.com/3d-models/cycladic-violin-shaped-figurine-0e1ca0f403d74648ae97b726214c63b6',
    caption: 'Early Cycladic I (Grotta-Pelos) schematic violin-shaped figurine 3D model.',
  },
  {
    slug: 'violin-magbread',
    figurineId: 'violin',
    uid: '484d0aa71a454edcb7e1fccc381e9524',
    label: '3D Scan — Violin Type (CC BY)',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    credit: 'Magbread (Sketchfab)',
    sourceUrl: 'https://sketchfab.com/3d-models/cycladic-violin-shaped-figurine-484d0aa71a454edcb7e1fccc381e9524',
    caption: 'Cycladic violin-shaped figurine 3D model.',
  },
];

function printHelp() {
  console.log(`Cycladic Figurines Atlas — 3D Model (.glb) Pipeline

Usage:
  SKETCHFAB_TOKEN=<token> node scripts/fetch-models.mjs [--sync] [--force] [--no-optimize]
  node scripts/fetch-models.mjs --optimize-only [--no-optimize] [--sync]

Options:
  --optimize-only   Re-optimize cached originals from .cache/models-raw/ offline
  --no-optimize     Skip Draco/WebP optimization and copy raw .glb files as-is
  --force           Re-download all models even if cached
  --sync            Wire existing assets/models/*.glb into data/figurines.json and rebuild index.html
  --help, -h        Show this message

Get a free Sketchfab API token at: https://sketchfab.com/settings/password

Catalog (${MODELS.length} open-licensed models):`);
  for (const m of MODELS) {
    console.log(`  - ${m.slug.padEnd(18)} [${m.figurineId.padEnd(6)}] ${m.license.padEnd(12)} ${m.credit}`);
  }
}

function loadMetaCache() {
  if (!fs.existsSync(META_CACHE)) return {};
  try {
    return JSON.parse(fs.readFileSync(META_CACHE, 'utf8'));
  } catch {
    return {};
  }
}

function saveMetaCache(meta) {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.writeFileSync(META_CACHE, JSON.stringify(meta, null, 2) + '\n', 'utf8');
}

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function fetchSketchfabGlb(model, destPath) {
  const apiUrl = `https://api.sketchfab.com/v3/models/${model.uid}/download`;
  const metaRes = await fetch(apiUrl, {
    headers: { Authorization: `Token ${TOKEN}` },
  });
  if (!metaRes.ok) {
    const body = await metaRes.text().catch(() => '');
    throw new Error(`Sketchfab API HTTP ${metaRes.status} for ${model.slug} (${model.uid}): ${body.slice(0, 200)}`);
  }
  const downloadInfo = await metaRes.json();
  const asset = downloadInfo.glb || downloadInfo.gltf;
  if (!asset?.url) {
    throw new Error(`No downloadable glb/gltf URL returned for ${model.slug} (${model.uid}).`);
  }
  if (!downloadInfo.glb && downloadInfo.gltf) {
    throw new Error(`Only zipped glTF archive returned for ${model.slug} (${model.uid}); expected direct GLB.`);
  }

  const binRes = await fetch(asset.url);
  if (!binRes.ok) {
    throw new Error(`HTTP ${binRes.status} downloading GLB binary for ${model.slug}`);
  }
  const buf = Buffer.from(await binRes.arrayBuffer());
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.writeFileSync(destPath, buf);
  return { bytes: buf.length, fetchedAt: new Date().toISOString() };
}

function optimizeGlb(rawPath, outPath, slug) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  if (NO_OPTIMIZE) {
    fs.copyFileSync(rawPath, outPath);
    return { method: 'copy', bytes: fs.statSync(outPath).size };
  }
  try {
    execFileSync(
      'npx',
      [
        '-y',
        '@gltf-transform/cli',
        'optimize',
        rawPath,
        outPath,
        '--compress',
        'draco',
        '--texture-compress',
        'webp',
        '--texture-size',
        '1024',
      ],
      { stdio: 'inherit' },
    );
    return { method: 'draco+webp', bytes: fs.statSync(outPath).size };
  } catch (err) {
    console.warn(`WARN: gltf-transform optimization failed for ${slug} (${err.message}); copying raw GLB.`);
    fs.copyFileSync(rawPath, outPath);
    return { method: 'copy-fallback', bytes: fs.statSync(outPath).size };
  }
}

function syncFigurineData() {
  const atlas = JSON.parse(fs.readFileSync(FIGURINES_PATH, 'utf8'));
  const byFigId = new Map(atlas.figurines.map((f) => [f.id, f]));
  let wired = 0;

  for (const model of MODELS) {
    const outPath = path.join(OUT_DIR, `${model.slug}.glb`);
    if (!fs.existsSync(outPath)) continue;
    const fig = byFigId.get(model.figurineId);
    if (!fig) continue;

    const relUrl = `./assets/models/${model.slug}.glb`;
    const entry = {
      type: 'glb',
      label: model.label,
      url: relUrl,
      credit: model.credit,
      license: model.license,
      licenseUrl: model.licenseUrl,
      sourceUrl: model.sourceUrl,
      caption: model.caption,
    };

    const existingIdx = fig.media.findIndex((m) => m.type === 'glb' && m.url === relUrl);
    if (existingIdx >= 0) {
      fig.media[existingIdx] = entry;
    } else {
      // Place local 3D scans right after museum photos and before the procedural 3D fallback
      const procIdx = fig.media.findIndex((m) => m.type === 'procedural');
      if (procIdx >= 0) {
        fig.media.splice(procIdx, 0, entry);
      } else {
        fig.media.push(entry);
      }
    }
    if (!fig.downloadUrl) {
      fig.downloadUrl = relUrl;
    }
    wired += 1;
  }

  fs.writeFileSync(FIGURINES_PATH, JSON.stringify(atlas, null, 2) + '\n', 'utf8');
  if (wired > 0) {
    const html = renderSiteHTML();
    fs.writeFileSync(INDEX_PATH, html, 'utf8');
  }
  console.log(`Synced ${wired} local .glb model(s) into data/figurines.json${wired > 0 ? ' and rebuilt index.html' : ''}.`);
}

async function main() {
  if (HELP) {
    printHelp();
    return;
  }

  const missingRaw = MODELS.filter((m) => FORCE_FETCH || !fs.existsSync(path.join(RAW_DIR, `${m.slug}.glb`)));
  if (!OPTIMIZE_ONLY && missingRaw.length > 0 && !TOKEN) {
    console.error(
      `Missing SKETCHFAB_TOKEN (needed to download ${missingRaw.length} missing model(s) from Sketchfab).\n` +
        'Get a free token at https://sketchfab.com/settings/password, then run:\n' +
        '  SKETCHFAB_TOKEN=<your-token> make models\n' +
        'Or re-optimize already cached originals offline with:\n' +
        '  node scripts/fetch-models.mjs --optimize-only',
    );
    process.exit(1);
  }

  const meta = loadMetaCache();

  for (const model of MODELS) {
    const rawPath = path.join(RAW_DIR, `${model.slug}.glb`);
    const outPath = path.join(OUT_DIR, `${model.slug}.glb`);

    if (!OPTIMIZE_ONLY && (FORCE_FETCH || !fs.existsSync(rawPath))) {
      console.log(`Fetching ${model.slug} (${model.uid}) ...`);
      const fetched = await fetchSketchfabGlb(model, rawPath);
      meta[model.slug] = { ...model, ...fetched };
      saveMetaCache(meta);
      console.log(`  Saved raw: ${rawPath} (${formatMB(fetched.bytes)})`);
    }

    if (!fs.existsSync(rawPath)) {
      console.warn(`SKIP: No cached raw file for ${model.slug} (${rawPath}).`);
      continue;
    }

    const result = optimizeGlb(rawPath, outPath, model.slug);
    const sizeNote = result.bytes > MAX_MODEL_BYTES ? ' [WARN: > 8 MB]' : '';
    console.log(`  Optimized ${model.slug} (${result.method}): ${formatMB(result.bytes)}${sizeNote}`);
  }

  if (SYNC) {
    syncFigurineData();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
