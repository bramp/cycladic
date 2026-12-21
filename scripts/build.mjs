// Static site generator for Cycladic Figurines Atlas.
// Compiles src/index.template.html + data/*.json + bundled/minified/hashed JS & CSS into dist/.
// Usage: node scripts/build.mjs [--check]

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import { escapeHTML } from '../js/data.js';
import { getSilhouetteSVG } from '../js/silhouettes.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const TEMPLATE_PATH = path.join(ROOT, 'src', 'index.template.html');
const DIST_DIR = path.join(ROOT, 'dist');

function readJSON(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

// Zero-dependency WebP dimension parser (supports VP8X, VP8, and VP8L chunks)
const webpDimCache = new Map();
function readWebpDimensions(relUrl) {
  if (typeof relUrl !== 'string' || !relUrl.startsWith('./') || !relUrl.toLowerCase().endsWith('.webp')) {
    return null;
  }
  if (webpDimCache.has(relUrl)) return webpDimCache.get(relUrl);
  const fullPath = path.join(ROOT, relUrl.slice(2));
  if (!fs.existsSync(fullPath)) {
    webpDimCache.set(relUrl, null);
    return null;
  }
  const buf = fs.readFileSync(fullPath);
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    webpDimCache.set(relUrl, null);
    return null;
  }
  const chunk = buf.toString('ascii', 12, 16);
  let dims = null;
  if (chunk === 'VP8X' && buf.length >= 30) {
    dims = {
      width: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
      height: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
    };
  } else if (chunk === 'VP8 ' && buf.length >= 30) {
    dims = {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  } else if (chunk === 'VP8L' && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    dims = {
      width: 1 + (bits & 0x3fff),
      height: 1 + ((bits >> 14) & 0x3fff),
    };
  }
  webpDimCache.set(relUrl, dims);
  return dims;
}

function imgDimAttrs(relUrl) {
  const dims = readWebpDimensions(relUrl);
  return dims ? ` width="${dims.width}" height="${dims.height}"` : '';
}

function renderNodeHTML(fig) {
  const specialCls = fig.isSpecial ? ' tree-node--special' : '';
  const thumb = fig.thumbnail
    ? `<img class="node-photo" src="${escapeHTML(fig.thumbnail)}" alt=""${imgDimAttrs(fig.thumbnail)} loading="lazy" decoding="async" />`
    : getSilhouetteSVG(fig.id);
  return `
    <button
      type="button"
      data-node-id="${escapeHTML(fig.id)}"
      class="tree-node${specialCls}"
    >
      <div class="node-thumb">
        ${thumb}
      </div>
      <div class="node-body">
        <div class="node-dates">${escapeHTML(fig.dates)}</div>
        <div class="node-name">${escapeHTML(fig.name)}</div>
        <div class="node-sub">${escapeHTML(fig.subtitle)}</div>
        <div class="node-foot">
          <span class="node-height">Avg. ${escapeHTML(fig.typicalHeightCm)} cm</span>
          <span class="node-action">Inspect →</span>
        </div>
      </div>
    </button>
  `;
}

function renderEraCardHTML(period) {
  const eyebrowMod =
    period.accent === 'azurite'
      ? ' era-eyebrow--azurite'
      : period.accent === 'slate'
        ? ' era-eyebrow--slate'
        : '';

  const deepDive = period.deepDiveLink?.href && period.deepDiveLink?.label
    ? `<a class="era-deep-link" href="${escapeHTML(period.deepDiveLink.href)}">${escapeHTML(period.deepDiveLink.label)}</a>`
    : '';

  return `
    <div class="era-card">
      <div class="era-eyebrow${eyebrowMod}">${escapeHTML(period.eyebrow)}</div>
      <h2 class="era-title">${escapeHTML(period.title)}</h2>
      <p class="era-narrative">${escapeHTML(period.narrative)}</p>
      ${deepDive}
      <div class="era-meta">
        <span>${escapeHTML(period.footerLeft)}</span>
        ${period.footerRight ? `<strong>${escapeHTML(period.footerRight)}</strong>` : ''}
      </div>
    </div>
  `;
}

function renderPeriodSection(period, figurineById) {
  const nodeHtml = (id) => {
    const fig = figurineById.get(id);
    return fig ? renderNodeHTML(fig) : '';
  };

  if (period.style === 'origins-root') {
    return `
      <section id="era-${escapeHTML(period.id)}" class="era-band era-band--origins" aria-label="${escapeHTML(period.title)}">
        ${renderEraCardHTML(period)}
        <div class="era-nodes">
          <div class="slot-root">${nodeHtml('neolithic-precursors')}</div>
        </div>
      </section>
    `;
  }

  if (period.id === 'ec1') {
    return `
      <section id="era-ec1" class="era-band" aria-label="${escapeHTML(period.title)}">
        ${renderEraCardHTML(period)}
        <div class="ec1-layout">
          <div class="ec1-fork-row">
            <div>${nodeHtml('violin')}</div>
            <div>${nodeHtml('plastiras')}</div>
          </div>
          <div class="ec1-converge-row">
            <div>${nodeHtml('louros')}</div>
          </div>
        </div>
      </section>
    `;
  }

  if (period.id === 'ec2') {
    return `
      <section id="era-ec2" class="era-band" aria-label="${escapeHTML(period.title)}">
        ${renderEraCardHTML(period)}
        <div class="ec2-layout">
          <div class="ec2-spine">
            <div>${nodeHtml('kapsala')}</div>
            <div>${nodeHtml('spedos')}</div>
            <div>${nodeHtml('dokathismata')}</div>
            <div>${nodeHtml('chalandriani')}</div>
          </div>
          <div class="ec2-branch">
            <div class="branch-label">Special Forms Branch</div>
            <div>${nodeHtml('harpist')}</div>
            <div>${nodeHtml('flutist')}</div>
          </div>
        </div>
      </section>
    `;
  }

  if (period.style === 'transition-band') {
    const items = (period.highlights || [])
      .map((h) => `<li>${escapeHTML(h)}</li>`)
      .join('');
    return `
      <section id="era-${escapeHTML(period.id)}" class="transition-band" aria-label="${escapeHTML(period.title)}">
        <div>
          <div class="era-eyebrow">${escapeHTML(period.eyebrow)}</div>
          <h2 class="era-title">${escapeHTML(period.title)}</h2>
          <p class="era-narrative">${escapeHTML(period.narrative)}</p>
        </div>
        <ul class="transition-highlights">${items}</ul>
      </section>
    `;
  }

  const note = period.horizonNote
    ? `<div class="horizon-note"><strong>${escapeHTML(period.horizonNote.eyebrow)}</strong>${escapeHTML(period.horizonNote.text)}</div>`
    : '';
  return `
    <section id="era-${escapeHTML(period.id)}" class="era-band" aria-label="${escapeHTML(period.title)}">
      ${renderEraCardHTML(period)}
      <div class="ec3-layout">
        <div class="ec3-nodes-row">
          ${(period.nodeIds || []).map((id) => `<div>${nodeHtml(id)}</div>`).join('')}
        </div>
        ${note}
      </div>
    </section>
  `;
}

function renderTreeHTML(atlas, figurineById) {
  return atlas.periods
    .map((period, idx) => {
      const divider = idx > 0 && period.style !== 'transition-band' ? '<div class="era-divider"></div>' : '';
      return divider + renderPeriodSection(period, figurineById);
    })
    .join('');
}

function renderFigurineChips(ids, figurineById) {
  return (ids || [])
    .map((id) => {
      const fig = figurineById.get(id);
      if (!fig) return '';
      return `<button type="button" class="island-chip" data-jump-figurine="${escapeHTML(fig.id)}">${escapeHTML(fig.name)} →</button>`;
    })
    .join('');
}

function renderIslandsHTML(islands, figurineById) {
  const contextLandmasses = (islands.mapContext?.landmasses || [])
    .map((land) => `<path class="map-land-context" d="${escapeHTML(land.path)}" />`)
    .join('');

  const contextLabels = (
    islands.mapContext?.labels ||
    (islands.mapContext?.landmasses || [])
      .filter((land) => land.name)
      .map((land) => ({
        name: land.name,
        x: land.labelX,
        y: land.labelY,
        isRegion: land.name === land.name.toUpperCase(),
      }))
  )
    .map(
      (lbl) =>
        `<text class="map-context-label${lbl.isRegion ? ' map-context-label--region' : ''}" x="${lbl.x}" y="${lbl.y}" text-anchor="middle">${escapeHTML(lbl.name)}</text>`,
    )
    .join('');

  const mapPins = islands.islands
    .map((isl) => {
      const lx = isl.labelX ?? isl.mapX;
      const ly = isl.labelY ?? isl.mapY;
      const anchor = isl.labelAnchor || 'middle';
      const shape = isl.path
        ? `<path class="island-shape" d="${escapeHTML(isl.path)}" />
           <circle class="pin-dot" cx="${isl.mapX}" cy="${isl.mapY}" r="3" />`
        : `<circle class="pin-subsite-ring" cx="${isl.mapX}" cy="${isl.mapY}" r="8" />
           <circle class="pin-body pin-subsite" cx="${isl.mapX}" cy="${isl.mapY}" r="${isl.radius || 4.5}" />`;
      return `
        <g class="map-pin${isl.isSubsite ? ' map-pin--subsite' : ''}" data-map-island="${escapeHTML(isl.id)}" tabindex="0" role="button" aria-label="Highlight ${escapeHTML(isl.name)}">
          ${shape}
          <text class="map-label" x="${lx}" y="${ly}" text-anchor="${escapeHTML(anchor)}">${escapeHTML(isl.name)}</text>
        </g>
      `;
    })
    .join('');

  const cards = islands.islands
    .map(
      (isl) => `
        <article class="info-card" id="island-card-${escapeHTML(isl.id)}" data-island-card="${escapeHTML(isl.id)}">
          <div class="info-card-eyebrow">${escapeHTML(isl.periodProminence)}</div>
          <h3 class="info-card-title">${escapeHTML(isl.name)}</h3>
          <div class="info-card-sub">${escapeHTML(isl.subtitle)}</div>
          <p class="info-card-body">${escapeHTML(isl.summary)}</p>
          <div class="info-card-meta"><strong>Geology:</strong> ${escapeHTML(isl.geology)}</div>
          <div class="info-card-meta"><strong>Key Sites:</strong> ${escapeHTML(isl.keySites.join(' · '))}</div>
          <div class="island-chips-row">${renderFigurineChips(isl.linkedFigurineIds, figurineById)}</div>
        </article>
      `,
    )
    .join('');

  return `
    <div class="islands-layout">
      <div class="map-frame islands-map-wrap">
        <svg viewBox="${escapeHTML(islands.mapViewBox || '0 0 600 450')}" class="islands-map-svg" role="img" aria-label="Geographic vector map of the Cycladic islands in the Aegean Sea">
          <defs>
            <linearGradient id="aegean-sea-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#EBF1F4" />
              <stop offset="100%" stop-color="#DCE6EC" />
            </linearGradient>
            <clipPath id="aegean-map-clip">
              <rect width="600" height="450" rx="8" />
            </clipPath>
          </defs>
          <rect width="600" height="450" rx="8" fill="url(#aegean-sea-grad)" />
          <g clip-path="url(#aegean-map-clip)">
            <g class="map-graticule" aria-hidden="true">
              <line x1="120" y1="0" x2="120" y2="450" />
              <line x1="320" y1="0" x2="320" y2="450" />
              <line x1="520" y1="0" x2="520" y2="450" />
              <line x1="0" y1="25" x2="600" y2="25" />
              <line x1="0" y1="275" x2="600" y2="275" />
            </g>
            <text class="map-water-label" x="50" y="340">AEGEAN SEA</text>
            <g class="map-context-layer" aria-hidden="true">${contextLandmasses}</g>
            <g class="map-graticule-labels" aria-hidden="true">
              <text x="124" y="442">24°E</text>
              <text x="324" y="442">25°E</text>
              <text x="524" y="442">26°E</text>
              <text x="8" y="21">38°N</text>
              <text x="8" y="271">37°N</text>
            </g>
            <g class="map-context-labels" aria-hidden="true">${contextLabels}</g>
            ${mapPins}
          </g>
          <g class="map-compass" transform="translate(558, 36)" aria-hidden="true">
            <circle cx="0" cy="0" r="16" />
            <polygon points="0,-12 4,3 0,0 -4,3" />
            <text x="0" y="-19" text-anchor="middle">N</text>
          </g>
          <g class="map-scale-bar" transform="translate(20, 412)" aria-hidden="true">
            <line x1="0" y1="6" x2="112.5" y2="6" />
            <line x1="0" y1="2" x2="0" y2="10" />
            <line x1="56.25" y1="3" x2="56.25" y2="9" />
            <line x1="112.5" y1="2" x2="112.5" y2="10" />
            <text x="0" y="-2">0</text>
            <text x="56.25" y="-2" text-anchor="middle">25</text>
            <text x="112.5" y="-2" text-anchor="end">50 km</text>
          </g>
        </svg>
        <p class="map-note">${escapeHTML(islands.mapNote)}</p>
      </div>
      <div class="cards-grid cards-grid--2 islands-cards">${cards}</div>
    </div>
  `;
}

function renderMeaningHTML(atlas, figurineById) {
  const cm = atlas.contextAndMeaning;

  const sectionCards = cm.sections
    .map(
      (sec) => `
        <article class="info-card">
          <div class="info-card-eyebrow info-card-eyebrow--cinnabar">${escapeHTML(sec.eyebrow)}</div>
          <h3 class="info-card-title">${escapeHTML(sec.title)}</h3>
          <p class="info-card-body">${escapeHTML(sec.body)}</p>
        </article>
      `,
    )
    .join('');

  const printLeads = (atlas.printReferenceLeads || [])
    .map(
      (lead) => `
        <li>
          <div>
            <strong>${escapeHTML(lead.name)}</strong> — <span class="info-card-sub">${escapeHTML(lead.owner)} · ${escapeHTML(lead.license)}</span>
            <div class="info-card-sub">${escapeHTML(lead.note)}</div>
          </div>
        </li>
      `,
    )
    .join('');

  const sources = (cm.sources || [])
    .map(
      (s) => `
        <li>
          <a class="ext-link" href="${escapeHTML(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(s.label)} ↗</a>
        </li>
      `,
    )
    .join('');

  const note = cm.postCanonicalNote;
  let postCanonicalHTML = '';
  if (note) {
    const factorsHTML = (note.factors || [])
      .map(
        (f) => `
          <div class="spotlight-factor">
            <div class="spotlight-factor-head">
              <span class="spotlight-num">${escapeHTML(f.number)}</span>
              <h4 class="spotlight-factor-title">${escapeHTML(f.title)}</h4>
            </div>
            <p class="spotlight-factor-body">${escapeHTML(f.body)}</p>
          </div>
        `,
      )
      .join('');

    let compareBtnHTML = '';
    if (Array.isArray(note.comparePair) && note.comparePair.length === 2) {
      const figA = figurineById.get(note.comparePair[0]);
      const figB = figurineById.get(note.comparePair[1]);
      if (figA && figB) {
        compareBtnHTML = `
          <button
            type="button"
            class="island-chip island-chip--compare"
            data-compare-a="${escapeHTML(note.comparePair[0])}"
            data-compare-b="${escapeHTML(note.comparePair[1])}"
          >
            Compare ${escapeHTML(figA.name)} vs. ${escapeHTML(figB.name)} ⇄
          </button>
        `;
      }
    }

    postCanonicalHTML = `
      <article id="${escapeHTML(note.id)}" class="spotlight-card">
        <div>
          <div class="info-card-eyebrow info-card-eyebrow--cinnabar">${escapeHTML(note.eyebrow)}</div>
          <h3 class="spotlight-title">${escapeHTML(note.title)}</h3>
          <p class="spotlight-lead">${escapeHTML(note.lead)}</p>
        </div>
        <div class="spotlight-grid">${factorsHTML}</div>
        <div class="spotlight-actions">
          ${renderFigurineChips(note.relatedFigurineIds, figurineById)}
          ${compareBtnHTML}
        </div>
      </article>
    `;
  }

  const archiveHubsHTML = (atlas.archiveHubs || [])
    .map(
      (hub) => `
        <li>
          <div>
            <a class="ext-link" href="${escapeHTML(hub.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(hub.label)} ↗</a>
            ${hub.note ? `<div class="info-card-sub">${escapeHTML(hub.note)}</div>` : ''}
          </div>
        </li>
      `,
    )
    .join('');

  return `
    <div class="section-stack">
      <p class="section-lead">${escapeHTML(cm.intro)}</p>
      <div class="cards-grid cards-grid--2">${sectionCards}</div>
      ${postCanonicalHTML}
      <div class="meaning-subgrid">
        <div>
          <h3 class="section-heading">3D Print &amp; Reference-Only Leads (CC BY-NC / Unconfirmed)</h3>
          <ul class="source-list">${printLeads}</ul>
        </div>
        <div id="meaning-sources">
          <h3 class="section-heading">Archaeological &amp; Museum Sources</h3>
          <ul class="source-list">${sources}</ul>
        </div>
      </div>
      ${archiveHubsHTML ? `
        <div id="additional-resources">
          <h3 class="section-heading">Additional 3D &amp; Museum Resources</h3>
          <ul class="source-list">${archiveHubsHTML}</ul>
        </div>
      ` : ''}
    </div>
  `;
}

function renderLicenseBadge(license, licenseUrl) {
  if (licenseUrl) {
    return `<a class="photo-license-badge" href="${escapeHTML(licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(license)}</a>`;
  }
  return `<span class="photo-license-badge">${escapeHTML(license)}</span>`;
}

function renderInspirationMedia(item) {
  if (item.photo) {
    const p = item.photo;
    const fitClass = p.fit === 'contain' ? ' inspiration-photo--contain' : '';
    return `
      <div class="inspiration-media${fitClass ? ' inspiration-media--gallery' : ''}">
        <img
          class="inspiration-photo${fitClass}"
          src="${escapeHTML(p.url)}"
          alt="${escapeHTML(p.alt || p.caption || item.artist)}"${imgDimAttrs(p.url)}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div class="inspiration-photo-credit">
        <span class="inspiration-credit-text" title="${escapeHTML(p.credit)}">${escapeHTML(p.credit)}</span>
        <span class="photo-credit-actions">
          ${renderLicenseBadge(p.license, p.licenseUrl)}
          <a class="ext-link" href="${escapeHTML(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(p.sourceLabel || 'Source')} ↗</a>
        </span>
      </div>
    `;
  }

  const ref = item.referenceLink || {};
  const silId = item.relatedFigurineIds?.[0] || 'spedos';
  return `
    <div class="inspiration-media inspiration-media--rights">
      <div class="rights-plaque-silhouette">${getSilhouetteSVG(silId)}</div>
      <div class="rights-plaque-copy">
        <span class="rights-plaque-badge">Rights-Reserved Work</span>
        <p class="rights-plaque-note">${escapeHTML(ref.rightsNote || 'Protected by copyright; view via the external reference link.')}</p>
      </div>
    </div>
    <div class="inspiration-photo-credit">
      <span class="inspiration-credit-text">External reference</span>
      ${ref.url ? `<a class="ext-link" href="${escapeHTML(ref.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(ref.label || 'View Work')} ↗</a>` : ''}
    </div>
  `;
}

function renderAfterlivesHTML(inspirations, figurineById) {
  const filters = inspirations.categories
    .map(
      (cat) => `
        <button
          type="button"
          class="filter-chip"
          data-filter-cat="${escapeHTML(cat.id)}"
          aria-pressed="${cat.id === 'all' ? 'true' : 'false'}"
        >
          ${escapeHTML(cat.label)}
        </button>
      `,
    )
    .join('');

  const cards = inspirations.items
    .map(
      (item) => `
        <article class="info-card inspiration-card" data-inspiration-cat="${escapeHTML(item.category)}">
          ${renderInspirationMedia(item)}
          <div class="inspiration-card-body">
            <span class="tag-badge tag-badge--${escapeHTML(item.category)}">${escapeHTML(item.categoryLabel)}</span>
            <h3 class="info-card-title">${escapeHTML(item.artist)}</h3>
            <div class="info-card-sub">${escapeHTML(item.works)} · ${escapeHTML(item.year)}</div>
            <p class="info-card-body">${escapeHTML(item.summary)}</p>
            <div class="info-card-meta"><strong>Medium:</strong> ${escapeHTML(item.medium)}</div>
            <div class="info-card-meta">${escapeHTML(item.note)}</div>
            <div class="island-chips-row">${renderFigurineChips(item.relatedFigurineIds, figurineById)}</div>
          </div>
        </article>
      `,
    )
    .join('');

  const queries = (inspirations.discoveryQueries || [])
    .map((q) => `<span class="query-pill">${escapeHTML(q)}</span>`)
    .join('');

  const sources = (inspirations.sources || [])
    .map(
      (s) => `
        <li>
          <a class="ext-link" href="${escapeHTML(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(s.label)} ↗</a>
        </li>
      `,
    )
    .join('');

  return `
    <div class="section-stack">
      <div class="disclaimer-banner" role="note">
        <strong>Non-Archaeological Reception Wing</strong>
        ${escapeHTML(inspirations.disclaimer)}
      </div>
      <div class="filter-row" role="group" aria-label="Filter inspirations by category">
        ${filters}
      </div>
      <div id="inspirations-grid" class="cards-grid cards-grid--3">${cards}</div>
      <div class="meaning-subgrid">
        <div class="meta-card">
          <h3 class="section-heading" style="margin:0;">Discovery Queries &amp; Platforms</h3>
          <div class="query-pills">${queries}</div>
          <p class="meta-note">Platforms: ${escapeHTML((inspirations.discoveryPlatforms || []).join(' · '))}</p>
        </div>
        <div>
          <h3 class="section-heading">Reception &amp; Modern Art Sources</h3>
          <ul class="source-list">${sources}</ul>
        </div>
      </div>
    </div>
  `;
}

function normalizeOutput(html) {
  return html
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n*$/, '\n');
}

async function bundleAssets() {
  const result = await esbuild.build({
    entryPoints: {
      app: path.join(ROOT, 'js', 'app.js'),
      main: path.join(ROOT, 'styles', 'main.css'),
    },
    bundle: true,
    minify: true,
    format: 'esm',
    target: ['es2022'],
    outdir: DIST_DIR,
    write: false,
  });

  let cssFile = '';
  let cssBytes = null;
  let jsFile = '';
  let jsBytes = null;

  for (const file of result.outputFiles) {
    const base = path.basename(file.path);
    const hash = crypto.createHash('sha256').update(file.contents).digest('hex').slice(0, 8);
    if (base === 'main.css') {
      cssFile = `main-${hash}.css`;
      cssBytes = Buffer.from(file.contents);
    } else if (base === 'app.js') {
      jsFile = `app-${hash}.js`;
      jsBytes = Buffer.from(file.contents);
    }
  }

  if (!cssFile || !jsFile) {
    throw new Error('Expected esbuild to produce both main.css and app.js outputs.');
  }

  return { cssFile, cssBytes, jsFile, jsBytes };
}

export function renderSiteHTML({ cssFile, jsFile }) {
  const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  const atlas = readJSON('data/figurines.json');
  const islands = readJSON('data/islands.json');
  const inspirations = readJSON('data/inspirations.json');

  const figurineById = new Map(atlas.figurines.map((f) => [f.id, f]));

  // Embed only the slim interactive payload needed by the Specimen and Compare modals
  const runtimeData = {
    figurines: atlas.figurines,
    archiveHubs: atlas.archiveHubs || [],
    islands: islands.islands.map(({ id, name }) => ({ id, name })),
  };
  const safeJSON = JSON.stringify(runtimeData).replace(/<\//g, '<\\/');
  const atlasDataTag = `  <script id="atlas-data" type="application/json">${safeJSON}</script>`;

  const compareOptionsHTML = atlas.figurines
    .map((f) => `<option value="${escapeHTML(f.id)}">${escapeHTML(f.name)}</option>`)
    .join('');

  const replacements = {
    '<!-- @MAIN_CSS -->': `./${cssFile}`,
    '<!-- @APP_JS -->': `./${jsFile}`,
    '<!-- @HERO_SPAN -->': escapeHTML(atlas.meta?.span || ''),
    '<!-- @HERO_DESCRIPTION -->': escapeHTML(atlas.meta?.heroDescription || ''),
    '<!-- @TREE_HTML -->': renderTreeHTML(atlas, figurineById),
    '<!-- @ISLANDS_HTML -->': renderIslandsHTML(islands, figurineById),
    '<!-- @MEANING_HTML -->': renderMeaningHTML(atlas, figurineById),
    '<!-- @AFTERLIVES_HTML -->': renderAfterlivesHTML(inspirations, figurineById),
    '<!-- @COMPARE_OPTIONS -->': compareOptionsHTML,
    '<!-- @ATLAS_DATA -->': atlasDataTag,
  };

  let html = template;
  for (const [marker, value] of Object.entries(replacements)) {
    if (!html.includes(marker)) {
      throw new Error(`Missing template marker ${marker} in src/index.template.html`);
    }
    html = html.replaceAll(marker, () => value);
  }

  return normalizeOutput(html);
}

export async function buildSite({ write = true } = {}) {
  const { cssFile, cssBytes, jsFile, jsBytes } = await bundleAssets();
  const html = renderSiteHTML({ cssFile, jsFile });

  if (write) {
    fs.rmSync(DIST_DIR, { recursive: true, force: true });
    fs.mkdirSync(DIST_DIR, { recursive: true });
    fs.writeFileSync(path.join(DIST_DIR, 'index.html'), html, 'utf8');
    fs.writeFileSync(path.join(DIST_DIR, cssFile), cssBytes);
    fs.writeFileSync(path.join(DIST_DIR, jsFile), jsBytes);
    fs.copyFileSync(path.join(ROOT, 'favicon.ico'), path.join(DIST_DIR, 'favicon.ico'));
    fs.copyFileSync(path.join(ROOT, 'site.webmanifest'), path.join(DIST_DIR, 'site.webmanifest'));
    fs.cpSync(path.join(ROOT, 'assets'), path.join(DIST_DIR, 'assets'), { recursive: true });
  }

  return { html, cssFile, cssBytes, jsFile, jsBytes };
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  if (process.argv.includes('--check')) {
    const expected = await buildSite({ write: false });
    const checks = [
      ['index.html', Buffer.from(expected.html, 'utf8')],
      [expected.cssFile, expected.cssBytes],
      [expected.jsFile, expected.jsBytes],
    ];
    const stale = [];
    for (const [rel, expectedBuf] of checks) {
      const target = path.join(DIST_DIR, rel);
      if (!fs.existsSync(target) || !fs.readFileSync(target).equals(expectedBuf)) {
        stale.push(`dist/${rel}`);
      }
    }
    if (stale.length > 0) {
      console.error(`Build output is out of date or missing (${stale.join(', ')}). Run \`node scripts/build.mjs\` (or \`make build\`).`);
      process.exit(1);
    }
    console.log(`BUILD CHECK PASSED: dist/index.html, dist/${expected.cssFile}, dist/${expected.jsFile} are up to date.`);
  } else {
    const { html, cssFile, cssBytes, jsFile, jsBytes } = await buildSite({ write: true });
    console.log(
      `BUILT dist/index.html (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB), ` +
        `dist/${cssFile} (${(cssBytes.length / 1024).toFixed(1)} KB), ` +
        `dist/${jsFile} (${(jsBytes.length / 1024).toFixed(1)} KB).`,
    );
  }
}
