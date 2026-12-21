// Build crisp Aegean/Cyclades vector SVG paths from Eurostat GISCO 1:1M coastlines (© EuroGeographics).
// Downloads and caches CNTR_RG_01M_2024_4326.geojson in .cache/gisco/.
// Usage: node scripts/build-map.mjs [--offline]

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CACHE_DIR = path.join(ROOT, '.cache', 'gisco');
const ISLANDS_PATH = path.join(ROOT, 'data', 'islands.json');
const OFFLINE = process.argv.includes('--offline');

const SOURCES = [
  {
    file: 'CNTR_RG_01M_2024_4326.geojson',
    url: 'https://gisco-services.ec.europa.eu/distribution/v2/countries/geojson/CNTR_RG_01M_2024_4326.geojson',
  },
];

// Equirectangular projection centered at 37.2°N (cos(37.2°) ≈ 0.7965)
const LON_MIN = 23.4;
const LON_MAX = 26.4;
const LAT_MIN = 36.3;
const LAT_MAX = 38.1;
const WIDTH = 600;
const HEIGHT = 450;
const SCALE_X = WIDTH / (LON_MAX - LON_MIN); // 200 px / deg lon
const SCALE_Y = HEIGHT / (LAT_MAX - LAT_MIN); // 250 px / deg lat
const SIMPLIFY_EPS = 0.35; // px tolerance for Douglas-Peucker
const MIN_CONTEXT_AREA = 0.4; // px²

const FEATURED_SEEDS = [
  { id: 'syros', lon: 24.92, lat: 37.44, labelLon: 24.92, labelLat: 37.55, anchor: 'middle' },
  { id: 'paros', lon: 25.19, lat: 37.06, labelLon: 25.18, labelLat: 36.93, anchor: 'middle' },
  { id: 'naxos', lon: 25.48, lat: 37.06, labelLon: 25.48, labelLat: 37.24, anchor: 'middle' },
  { id: 'keros', lon: 25.65, lat: 36.89, labelLon: 25.65, labelLat: 36.81, anchor: 'middle' },
  { id: 'amorgos', lon: 25.90, lat: 36.84, labelLon: 25.94, labelLat: 36.75, anchor: 'middle' },
  { id: 'melos', lon: 24.44, lat: 36.69, labelLon: 24.44, labelLat: 36.59, anchor: 'middle' },
];

const CONTEXT_LABELS = [
  { name: 'ATTICA', lon: 23.74, lat: 37.94, isRegion: true },
  { name: 'EUBOEA', lon: 24.38, lat: 38.03, isRegion: true },
  { name: 'Andros', lon: 24.85, lat: 37.84 },
  { name: 'Tinos', lon: 25.14, lat: 37.59 },
  { name: 'Mykonos', lon: 25.38, lat: 37.44 },
  { name: 'Kea', lon: 24.33, lat: 37.62 },
  { name: 'Kythnos', lon: 24.42, lat: 37.39 },
  { name: 'Serifos', lon: 24.48, lat: 37.16 },
  { name: 'Sifnos', lon: 24.70, lat: 36.97 },
  { name: 'Ios', lon: 25.33, lat: 36.72 },
  { name: 'Thera', lon: 25.45, lat: 36.41 },
  { name: 'Anafi', lon: 25.78, lat: 36.37 },
];

function project(lon, lat) {
  return [(lon - LON_MIN) * SCALE_X, (LAT_MAX - lat) * SCALE_Y];
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function polygonArea(ring) {
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    area += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  }
  return Math.abs(area) / 2;
}

function polygonCentroid(ring) {
  let cx = 0;
  let cy = 0;
  let signed = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    signed += cross;
    cx += (ring[j][0] + ring[i][0]) * cross;
    cy += (ring[j][1] + ring[i][1]) * cross;
  }
  if (Math.abs(signed) < 1e-6) {
    const sum = ring.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]], [0, 0]);
    return [sum[0] / ring.length, sum[1] / ring.length];
  }
  return [cx / (3 * signed), cy / (3 * signed)];
}

function pointInRing(pt, ring) {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Sutherland-Hodgman polygon clip against [0, WIDTH] x [0, HEIGHT]
function clipToViewport(points) {
  const edges = [
    { inside: (p) => p[0] >= 0, intersect: (a, b) => [0, a[1] + ((b[1] - a[1]) * (0 - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[0] <= WIDTH, intersect: (a, b) => [WIDTH, a[1] + ((b[1] - a[1]) * (WIDTH - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[1] >= 0, intersect: (a, b) => [a[0] + ((b[0] - a[0]) * (0 - a[1])) / (b[1] - a[1]), 0] },
    { inside: (p) => p[1] <= HEIGHT, intersect: (a, b) => [a[0] + ((b[0] - a[0]) * (HEIGHT - a[1])) / (b[1] - a[1]), HEIGHT] },
  ];
  let out = points;
  for (const edge of edges) {
    if (out.length === 0) break;
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const curr = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      const currIn = edge.inside(curr);
      const prevIn = edge.inside(prev);
      if (currIn) {
        if (!prevIn) out.push(edge.intersect(prev, curr));
        out.push(curr);
      } else if (prevIn) {
        out.push(edge.intersect(prev, curr));
      }
    }
  }
  return out;
}

function perpDist(pt, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return Math.hypot(pt[0] - a[0], pt[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / lenSq));
  return Math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy));
}

function douglasPeucker(pts, eps) {
  if (pts.length <= 2) return pts;
  let maxDist = -1;
  let maxIdx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDist(pts[i], pts[0], pts[end]);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > eps) {
    const left = douglasPeucker(pts.slice(0, maxIdx + 1), eps);
    const right = douglasPeucker(pts.slice(maxIdx), eps);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[end]];
}

function simplifyClosedRing(ring, eps) {
  if (ring.length <= 4) return ring;
  // Split at the vertex farthest from vertex 0 so closed simplification preserves shape
  let farIdx = 0;
  let farDist = -1;
  for (let i = 1; i < ring.length; i++) {
    const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
    if (d > farDist) {
      farDist = d;
      farIdx = i;
    }
  }
  const part1 = douglasPeucker(ring.slice(0, farIdx + 1), eps);
  const part2 = douglasPeucker(ring.slice(farIdx).concat([ring[0]]), eps);
  return part1.slice(0, -1).concat(part2.slice(0, -1));
}

function ringToPath(ring) {
  const deduped = [];
  for (const [x, y] of ring) {
    const rx = round1(x);
    const ry = round1(y);
    const prev = deduped[deduped.length - 1];
    if (!prev || prev[0] !== rx || prev[1] !== ry) {
      deduped.push([rx, ry]);
    }
  }
  if (deduped.length >= 2) {
    const first = deduped[0];
    const last = deduped[deduped.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) deduped.pop();
  }
  if (deduped.length < 3) return null;
  const parts = [`M${deduped[0][0]},${deduped[0][1]}`];
  for (let i = 1; i < deduped.length; i++) {
    parts.push(`L${deduped[i][0]},${deduped[i][1]}`);
  }
  parts.push('Z');
  return { path: parts.join(' '), vertices: deduped.length };
}

function ringIntersectsBBox(ring) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of ring) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return maxLon >= LON_MIN && minLon <= LON_MAX && maxLat >= LAT_MIN && minLat <= LAT_MAX;
}

function extractRings(geojson, sourceTag) {
  const rings = [];
  for (const feature of geojson.features || []) {
    if (feature.properties?.CNTR_ID && feature.properties.CNTR_ID !== 'EL') continue;
    const geom = feature.geometry;
    if (!geom) continue;
    const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
    for (const poly of polys) {
      const outer = poly[0];
      if (!outer || outer.length < 4) continue;
      if (!ringIntersectsBBox(outer)) continue;
      const open = outer.slice(0, -1);
      const projected = open.map(([lon, lat]) => project(lon, lat));
      const clipped = clipToViewport(projected);
      if (clipped.length < 3) continue;
      const area = polygonArea(clipped);
      if (area < 0.2) continue;
      const simplified = simplifyClosedRing(clipped, SIMPLIFY_EPS);
      const pathObj = ringToPath(simplified);
      if (!pathObj) continue;
      rings.push({
        sourceTag,
        ring: clipped,
        area,
        centroid: polygonCentroid(clipped),
        path: pathObj.path,
        vertices: pathObj.vertices,
        rawVertices: clipped.length,
      });
    }
  }
  return rings;
}

async function ensureSources() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  for (const src of SOURCES) {
    const dest = path.join(CACHE_DIR, src.file);
    if (fs.existsSync(dest)) continue;
    if (OFFLINE) {
      throw new Error(`Missing cached file ${dest} (re-run without --offline to download).`);
    }
    console.log(`Downloading ${src.url} ...`);
    const res = await fetch(src.url);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${src.url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(dest, buf);
  }
}

function dedupeRings(rings) {
  // Minor islands may duplicate a few polygons from land; skip exact/near-identical centroids+areas
  const kept = [];
  for (const r of rings) {
    const dup = kept.some(
      (k) =>
        Math.abs(k.centroid[0] - r.centroid[0]) < 1.5 &&
        Math.abs(k.centroid[1] - r.centroid[1]) < 1.5 &&
        Math.abs(k.area - r.area) / Math.max(k.area, r.area) < 0.25,
    );
    if (!dup) kept.push(r);
  }
  return kept;
}

async function main() {
  await ensureSources();
  const allRings = [];
  for (const src of SOURCES) {
    const data = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, src.file), 'utf8'));
    allRings.push(...extractRings(data, 'gisco-1m'));
  }

  const rings = dedupeRings(allRings);
  console.log(`Extracted ${rings.length} clipped polygons inside viewport (${allRings.length} before dedupe).`);
  const smallCyclades = rings.filter((r) => {
    const lon = LON_MIN + r.centroid[0] / SCALE_X;
    const lat = LAT_MAX - r.centroid[1] / SCALE_Y;
    return lon >= 25.38 && lon <= 25.9 && lat >= 36.78 && lat <= 37.15 && r.area >= MIN_CONTEXT_AREA;
  });
  console.log(`Small Cyclades polygons (incl. Naxos SE / Iraklia / Schinoussa / Koufonisia / Keros / Donousa): ${smallCyclades.length}`);

  const usedIndices = new Set();
  const matched = new Map();

  for (const seed of FEATURED_SEEDS) {
    const pt = project(seed.lon, seed.lat);
    let bestIdx = -1;
    // Prefer polygon containing seed point (smallest area wins if overlapping)
    let bestArea = Infinity;
    for (let i = 0; i < rings.length; i++) {
      if (usedIndices.has(i)) continue;
      if (pointInRing(pt, rings[i].ring) && rings[i].area < bestArea) {
        bestArea = rings[i].area;
        bestIdx = i;
      }
    }
    // Fallback: nearest centroid within 12 px
    if (bestIdx === -1) {
      let bestDist = 12;
      for (let i = 0; i < rings.length; i++) {
        if (usedIndices.has(i)) continue;
        const d = Math.hypot(rings[i].centroid[0] - pt[0], rings[i].centroid[1] - pt[1]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
    }
    if (bestIdx !== -1) {
      usedIndices.add(bestIdx);
      matched.set(seed.id, rings[bestIdx]);
      console.log(
        `Matched ${seed.id}: ${rings[bestIdx].sourceTag}, area=${rings[bestIdx].area.toFixed(1)}px², ` +
          `vertices=${rings[bestIdx].rawVertices} -> ${rings[bestIdx].vertices}`,
      );
    } else {
      console.warn(`WARN: No GISCO 1:1M polygon matched "${seed.id}" — preserving existing path.`);
    }
  }

  const contextLandmasses = [];
  let ctxIdx = 1;
  for (let i = 0; i < rings.length; i++) {
    if (usedIndices.has(i)) continue;
    if (rings[i].area < MIN_CONTEXT_AREA) continue;
    contextLandmasses.push({ id: `land-${ctxIdx++}`, path: rings[i].path });
  }

  const islandsData = JSON.parse(fs.readFileSync(ISLANDS_PATH, 'utf8'));
  islandsData.mapViewBox = `0 0 ${WIDTH} ${HEIGHT}`;
  islandsData.mapNote =
    'Geographic map of the Cycladic archipelago in the central Aegean Sea (Eurostat GISCO 1:1M coastlines, © EuroGeographics). Select any highlighted island or site marker to inspect its geological resources and linked figurine types.';
  islandsData.mapContext = {
    landmasses: contextLandmasses,
    labels: CONTEXT_LABELS.map((lbl) => {
      const [x, y] = project(lbl.lon, lbl.lat);
      const out = { name: lbl.name, x: round1(x), y: round1(y) };
      if (lbl.isRegion) out.isRegion = true;
      return out;
    }),
  };

  for (const isl of islandsData.islands) {
    const seed = FEATURED_SEEDS.find((s) => s.id === isl.id);
    if (!seed) continue;
    const [mx, my] = project(seed.lon, seed.lat);
    const [lx, ly] = project(seed.labelLon, seed.labelLat);
    isl.mapX = round1(mx);
    isl.mapY = round1(my);
    isl.labelX = round1(lx);
    isl.labelY = round1(ly);
    isl.labelAnchor = seed.anchor;
    if (matched.has(isl.id)) {
      isl.path = matched.get(isl.id).path;
    }
  }

  fs.writeFileSync(ISLANDS_PATH, JSON.stringify(islandsData, null, 2) + '\n', 'utf8');
  console.log(
    `Updated data/islands.json: ${matched.size}/${FEATURED_SEEDS.length} featured islands from GISCO 1:1M, ` +
      `${contextLandmasses.length} context landmass polygons.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
