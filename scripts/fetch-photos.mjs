/* Two-stage open-license museum photo pipeline (CC0 / CC BY / CC BY-SA):
 *
 *   Stage 1 (Fetch originals)  -> .cache/photos-raw/<slug>.img  (gitignored)
 *   Stage 2 (Crop & optimize)  -> assets/img/photos/<slug>.webp (committed)
 *
 * Crops live in scripts/photo-crops.json (edit directly or with `node scripts/crop-editor.mjs`).
 * Requires Node.js 22+ and ImageMagick (`magick`).
 *
 * Usage:
 *   node scripts/fetch-photos.mjs                  # fetch missing originals, crop & optimize all
 *   node scripts/fetch-photos.mjs --optimize-only  # re-crop & re-encode from .cache/photos-raw/ offline
 *   node scripts/fetch-photos.mjs --force          # re-download all originals
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const RAW_DIR = path.join(ROOT, '.cache', 'photos-raw');
export const OUT_DIR = path.join(ROOT, 'assets', 'img', 'photos');
export const CROPS_FILE = path.join(import.meta.dirname, 'photo-crops.json');
export const META_CACHE = path.join(RAW_DIR, 'metadata.json');

const UA = 'CycladicFigurinesAtlas/1.0 (https://bramp.net; educational static atlas)';
const MAX_BYTES = 450 * 1024;

const OPTIMIZE_ONLY = process.argv.includes('--optimize-only');
const FORCE_FETCH = process.argv.includes('--force');

export const PHOTOS = [
  // 1. Neolithic Precursors (Met CC0 primary)
  { slug: 'neolithic-met-1972', source: 'met', objectId: 255417 },
  { slug: 'neolithic-saliagos-paros', source: 'wikimedia', title: 'File:Fette Frau von Saliagos 02.jpg' },

  // 2. Violin-Shaped (EC I)
  { slug: 'violin-nama-5848', source: 'wikimedia', title: 'File:EC I violin-shaped female figurine - Αθήνα EAM 5848.jpg' },
  { slug: 'violin-nama-4856', source: 'wikimedia', title: 'File:Cycladic figurines, violin-shaped, NAMA 4856, 225494.jpg' },

  // 3. Plastiras (Met CC0 primary!)
  { slug: 'plastiras-met-45', source: 'met', objectId: 254533 },
  { slug: 'plastiras-louvre-ma3520', source: 'wikimedia', title: 'File:Plastiras figurine Louvre Ma3520.jpg' },
  { slug: 'plastiras-nama', source: 'wikimedia', title: 'File:EC I Plastiras type female figurine - Αθήνα EAM.jpg' },

  // 4. Louros (EC I–II transitional)
  { slug: 'louros-nama-11340', source: 'wikimedia', title: 'File:EC I-II Louros type female figurine - Αθήνα EAM 11340.jpg' },
  { slug: 'louros-ashmolean-1966', source: 'wikimedia', title: 'File:EC I-II Louros type female figurine - Oxford AM AN 1966-642.jpg' },
  { slug: 'louros-paros-precanonical', source: 'wikimedia', title: 'File:Precanonical female figurine from Paros.jpg' },

  // 5. Kapsala (Met CC0 primary)
  { slug: 'kapsala-met-1972', source: 'met', objectId: 255415 },
  { slug: 'kapsala-bm-a10', source: 'wikimedia', title: 'File:Cycladic figurine, 2800–2700 BC, BM Cat Sculpture A10, 154404.jpg' },
  { slug: 'kapsala-schematic-01', source: 'wikimedia', title: 'File:Schematic female figurine of the Kapsala variety 01.jpg' },

  // 6. Spedos (2 Met CC0 masterpieces first!)
  { slug: 'spedos-met-68', source: 'met', objectId: 255275 },
  { slug: 'spedos-met-34', source: 'met', objectId: 253423 },
  { slug: 'spedos-nama-6195', source: 'wikimedia', title: 'File:EC II early Spedos type female figurine - Αθήνα EAM 6195.jpg' },
  { slug: 'spedos-bm-a18', source: 'wikimedia', title: 'File:Cycladic figurine woman, marble, Spedos, 2700–2500 BC, BM, A18, 142699.jpg' },

  // 7. Dokathismata (EC II angular FAF)
  { slug: 'dokathismata-nama-6174', source: 'wikimedia', title: 'File:EC II Dokathismata type female figurine - Αθήνα EAM 6174 - 01.jpg' },
  { slug: 'dokathismata-bm-a15', source: 'wikimedia', title: 'File:Cycladic figurine woman, marble, Dokathismata, 2500–2300 BC, BM, A15, 142670.jpg' },
  { slug: 'dokathismata-ashmolean-ae170', source: 'wikimedia', title: 'File:EC II Dokathismata type female figurine - Oxford AM AE 170 - 02.jpg' },

  // 8. Chalandriani (Met CC0 primary!)
  { slug: 'chalandriani-met-1977', source: 'met', objectId: 255595 },
  { slug: 'chalandriani-postcanonical', source: 'wikimedia', title: 'File:Periodo cicladico EC II-EC III, tipo post-canonico, figurina femminile, varietà chalandriani.jpg' },

  // 9. Seated Harpist (2 Met CC0 studio angles + Keros NAMA!)
  { slug: 'harpist-met-47', source: 'met', objectId: 254587 },
  { slug: 'harpist-met-47-side', source: 'wikimedia', title: 'File:Marble seated harp player MET DP257981.jpg' },
  { slug: 'harpist-nama-3908', source: 'wikimedia', title: 'File:Harpist of Keros, 2800-2200 BC, NAMA 3908, 225488.jpg' },

  // 10. Double-Flute Player (tightly cropped NAMA 3910 + Met CC0 male figure!)
  { slug: 'flutist-nama-3910-front', source: 'wikimedia', title: 'File:EC II early Spedos type male flute player - Αθήνα EAM 3910 - 01.jpg' },
  { slug: 'flutist-nama-3910-angle', source: 'wikimedia', title: 'File:EC II early Spedos type male flute player - Αθήνα EAM 3910 - 02.jpg' },
  { slug: 'flutist-met-1972', source: 'met', objectId: 255416 },

  // 11. Phylakopi I (EC III)
  { slug: 'phylakopi-akrotiri-2130', source: 'wikimedia', title: 'File:EC III Phylakopi type schematic figurine from Akrotiri - Φηρά ΜΠΘ 2130.jpg' },
  { slug: 'phylakopi-melos-nama', source: 'wikimedia', title: 'File:NAMA06-20-24, Marble figure figurine with arms folded under the breasts, a head and the upper part of similar marble figurines from Phylakopi, Melos.jpg' },

  // 12. Ayia Irini (EC III)
  { slug: 'ayia-irini-thera-schematic', source: 'wikimedia', title: 'File:EC I-III schematic figurine from Thera - Φηρά ΜΠΘ.jpg' },
  { slug: 'ayia-irini-nama-8530', source: 'wikimedia', title: 'File:EC I schematic female figurine - Αθήνα EAM 8530.jpg' },

  // Afterlives / Inspired By (open-license modern & museum reception)
  { slug: 'afterlife-brancusi', source: 'wikimedia', title: 'File:Constantin Brancusi, Portrait of Mlle Pogany, 1912, Philadelphia Museum of Modern Art, Philadelphia.jpg' },
  { slug: 'afterlife-modigliani', source: 'wikimedia', title: "File:Woman's Head MET DT203050.jpg" },
  { slug: 'afterlife-moore', source: 'wikimedia', title: 'File:Moon Head by Henry Moore, Tate Liverpool.jpg' },
  { slug: 'afterlife-mca-gallery', source: 'wikimedia', title: 'File:Atene, Museo di arte cicladica, lato nuovo, interno 00.jpg' },
  { slug: 'afterlife-aegean-minimalism', source: 'wikimedia', title: 'File:Santorini 82.jpg' },
  {
    slug: 'afterlife-xanthi-ioannidou',
    source: 'google-sites',
    pageUrl: 'https://sites.google.com/view/ioannidouartgallery',
    imageIndex: 2,
    sourceUrl: 'https://sites.google.com/view/ioannidouartgallery',
    license: 'With permission',
    licenseUrl: '',
    artist: 'Xanthi Ioannidou',
  },
];

export function loadCrops() {
  if (!fs.existsSync(CROPS_FILE)) return {};
  return JSON.parse(fs.readFileSync(CROPS_FILE, 'utf8'));
}

export function saveCrops(crops) {
  const ordered = {};
  for (const p of PHOTOS) {
    if (crops[p.slug]) ordered[p.slug] = crops[p.slug];
  }
  for (const [k, v] of Object.entries(crops)) {
    if (!(k in ordered)) ordered[k] = v;
  }
  const lines = Object.entries(ordered).map(
    ([slug, c]) =>
      `  ${JSON.stringify(slug)}: { "x": ${c.x}, "y": ${c.y}, "w": ${c.w}, "h": ${c.h} }`,
  );
  fs.writeFileSync(CROPS_FILE, '{\n' + lines.join(',\n') + '\n}\n', 'utf8');
}

export function normalizeCrop(crop) {
  if (!crop) return { x: 0, y: 0, w: 1, h: 1 };
  const round = (n) => Math.round(n * 1000) / 1000;
  const x = Math.max(0, Math.min(0.98, Number(crop.x) || 0));
  const y = Math.max(0, Math.min(0.98, Number(crop.y) || 0));
  const w = Math.max(0.02, Math.min(1 - x, Number(crop.w) || 1));
  const h = Math.max(0.02, Math.min(1 - y, Number(crop.h) || 1));
  return { x: round(x), y: round(y), w: round(w), h: round(h) };
}

export function getImageSize(filePath) {
  const out = execFileSync('magick', ['identify', '-auto-orient', '-format', '%w %h', filePath], {
    encoding: 'utf8',
  }).trim();
  const [w, h] = out.split(/\s+/).map(Number);
  return { w, h };
}

export function optimizeFromRaw(rawFile, outFile, crop) {
  const { w, h } = getImageSize(rawFile);
  const args = [rawFile, '-auto-orient'];
  const c = crop ? normalizeCrop(crop) : null;

  if (c && !(c.x === 0 && c.y === 0 && c.w === 1 && c.h === 1)) {
    const cx = Math.max(0, Math.round(w * c.x));
    const cy = Math.max(0, Math.round(h * c.y));
    const cw = Math.max(1, Math.min(w - cx, Math.round(w * c.w)));
    const ch = Math.max(1, Math.min(h - cy, Math.round(h * c.h)));
    args.push('-crop', `${cw}x${ch}+${cx}+${cy}`, '+repage');
  }

  for (const quality of [82, 74, 66]) {
    execFileSync('magick', [
      ...args,
      '-resize', '960x960>',
      '-strip',
      '-quality', String(quality),
      outFile,
    ]);
    const size = fs.statSync(outFile).size;
    if (size <= MAX_BYTES) return { size, quality };
  }
  const finalSize = fs.statSync(outFile).size;
  throw new Error(`${path.basename(outFile)} still exceeds ${MAX_BYTES} bytes (${finalSize})`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function downloadBuffer(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function resolveMet(entry) {
  const data = await fetchJson(
    `https://collectionapi.metmuseum.org/public/collection/v1/objects/${entry.objectId}`,
  );
  if (!data.isPublicDomain) {
    throw new Error(`Met object ${entry.objectId} is not Public Domain / CC0`);
  }
  const imgUrl = data.primaryImage || data.primaryImageSmall;
  if (!imgUrl) throw new Error(`Met object ${entry.objectId} has no image URL`);
  return {
    imgUrl,
    sourceUrl: data.objectURL,
    accession: data.accessionNumber,
    title: data.title,
    dimensions: data.dimensions,
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    artist: data.creditLine || 'The Metropolitan Museum of Art',
  };
}

async function resolveGoogleSites(entry) {
  const res = await fetch(entry.pageUrl, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${entry.pageUrl}`);
  const html = await res.text();
  const urls = [...new Set(html.match(/https:\/\/sites\.google\.com\/sitesv-images-rt\/[^"'\s<>)]+/g) || [])];
  const imgUrl = urls[entry.imageIndex];
  if (!imgUrl) {
    throw new Error(`Image index ${entry.imageIndex} not found on ${entry.pageUrl} (${urls.length} found)`);
  }
  return {
    imgUrl,
    sourceUrl: entry.sourceUrl,
    license: entry.license,
    licenseUrl: entry.licenseUrl || '',
    artist: entry.artist || '',
  };
}

async function resolveWikimediaMap(titles) {
  const map = new Map();
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json' +
    `&titles=${encodeURIComponent(titles.join('|'))}` +
    '&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1600';
  const data = await fetchJson(url);
  for (const page of Object.values(data.query?.pages || {})) {
    const ii = page.imageinfo?.[0];
    if (!ii) continue;
    const m = ii.extmetadata || {};
    map.set(page.title, {
      imgUrl: ii.thumburl || ii.url,
      sourceUrl: ii.descriptionurl,
      license: m.LicenseShortName?.value || 'UNKNOWN',
      licenseUrl: m.LicenseUrl?.value || '',
      artist: (m.Artist?.value || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
    });
  }
  return map;
}

async function main() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const crops = loadCrops();
  const cachedMeta = fs.existsSync(META_CACHE)
    ? JSON.parse(fs.readFileSync(META_CACHE, 'utf8'))
    : {};

  let wikiInfo = new Map();
  if (!OPTIMIZE_ONLY) {
    const needWiki = PHOTOS.filter(
      (p) =>
        p.source === 'wikimedia' &&
        (FORCE_FETCH || !fs.existsSync(path.join(RAW_DIR, `${p.slug}.img`)) || !cachedMeta[p.slug]),
    ).map((p) => p.title);
    if (needWiki.length > 0) {
      wikiInfo = await resolveWikimediaMap(needWiki);
    }
  }

  let ok = 0;
  const failures = [];

  for (const entry of PHOTOS) {
    const rawFile = path.join(RAW_DIR, `${entry.slug}.img`);
    const outFile = path.join(OUT_DIR, `${entry.slug}.webp`);

    try {
      const needDownload = !OPTIMIZE_ONLY && (FORCE_FETCH || !fs.existsSync(rawFile) || !cachedMeta[entry.slug]);
      if (needDownload) {
        const info =
          entry.source === 'met'
            ? await resolveMet(entry)
            : entry.source === 'google-sites'
              ? await resolveGoogleSites(entry)
              : entry.source === 'url'
                ? {
                    imgUrl: entry.imgUrl,
                    sourceUrl: entry.sourceUrl,
                    license: entry.license,
                    licenseUrl: entry.licenseUrl || '',
                    artist: entry.artist || '',
                  }
                : wikiInfo.get(entry.title);
        if (!info) throw new Error(`No API metadata for ${entry.title || entry.objectId || entry.slug}`);

        await sleep(300);
        const buf = await downloadBuffer(info.imgUrl);
        fs.writeFileSync(rawFile, buf);
        cachedMeta[entry.slug] = info;
      }

      if (!fs.existsSync(rawFile)) {
        throw new Error(`Missing cached original ${rawFile} (run without --optimize-only)`);
      }

      const { size, quality } = optimizeFromRaw(rawFile, outFile, crops[entry.slug]);
      const lic = cachedMeta[entry.slug]?.license || 'cached';
      console.log(`OK   ${entry.slug}.webp (${(size / 1024).toFixed(1)} KB, q${quality}) — ${lic}`);
      ok += 1;
    } catch (err) {
      console.error(`FAIL ${entry.slug}: ${err.message}`);
      failures.push({ slug: entry.slug, error: err.message });
    }
  }

  fs.writeFileSync(META_CACHE, JSON.stringify(cachedMeta, null, 2) + '\n', 'utf8');

  const expected = new Set(PHOTOS.map((p) => `${p.slug}.webp`));
  for (const file of fs.readdirSync(OUT_DIR)) {
    if (file.endsWith('.webp') && !expected.has(file)) {
      fs.unlinkSync(path.join(OUT_DIR, file));
      console.log(`PRUNE ${file}`);
    }
  }

  console.log(`\nCrops file: ${CROPS_FILE}`);
  console.log(`Stage 1 cache: ${RAW_DIR}`);
  console.log(`Stage 2 output: ${ok}/${PHOTOS.length} optimized photos in assets/img/photos/.`);
  if (failures.length > 0) {
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
