/* On-page Atlas Context Sections: Geography & Islands, Context & Meaning, Afterlives / Inspired By */

import { escapeHTML } from './data.js';
import { getSilhouetteSVG } from './silhouettes.js';

export function initContextSections({
  islandsMount,
  meaningMount,
  afterlivesMount,
  atlas,
  islands,
  inspirations,
  figurineById,
  onSelectFigurine,
  onCompareFigurines,
}) {
  let activeFilter = 'all';

  function renderFigurineChips(ids) {
    return (ids || [])
      .map((id) => {
        const fig = figurineById.get(id);
        if (!fig) return '';
        return `<button type="button" class="island-chip" data-jump-figurine="${escapeHTML(fig.id)}">${escapeHTML(fig.name)} →</button>`;
      })
      .join('');
  }

  function bindFigurineChips(container) {
    container.querySelectorAll('[data-jump-figurine]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelectFigurine(btn.dataset.jumpFigurine);
      });
    });
  }

  // --- Section 1: Geography & Islands ---
  function renderIslandsSection() {
    if (!islandsMount) return;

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
            <div class="island-chips-row">${renderFigurineChips(isl.linkedFigurineIds)}</div>
          </article>
        `,
      )
      .join('');

    islandsMount.innerHTML = `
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

    islandsMount.querySelectorAll('[data-map-island]').forEach((pin) => {
      const activate = () => focusIsland(pin.dataset.mapIsland);
      pin.addEventListener('click', activate);
      pin.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });

    islandsMount.querySelectorAll('[data-island-card]').forEach((card) => {
      const setMapActive = (active) => {
        const id = card.dataset.islandCard;
        islandsMount.querySelectorAll('[data-map-island]').forEach((pin) => {
          pin.classList.toggle('is-active', active && pin.dataset.mapIsland === id);
        });
      };
      card.addEventListener('mouseenter', () => setMapActive(true));
      card.addEventListener('mouseleave', () => setMapActive(false));
      card.addEventListener('focusin', () => setMapActive(true));
      card.addEventListener('focusout', () => setMapActive(false));
    });

    bindFigurineChips(islandsMount);
  }

  function focusIsland(islandId) {
    if (!islandsMount) return;
    islandsMount.querySelectorAll('[data-map-island]').forEach((pin) => {
      pin.classList.toggle('is-active', pin.dataset.mapIsland === islandId);
    });
    let targetCard = null;
    islandsMount.querySelectorAll('[data-island-card]').forEach((card) => {
      const match = card.dataset.islandCard === islandId;
      card.classList.toggle('is-highlighted', match);
      if (match) targetCard = card;
    });
    if (targetCard) {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // --- Section 2: Context & Meaning ---
  function renderMeaningSection() {
    if (!meaningMount) return;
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
            <span class="tier-badge tier-badge--placeholder">${escapeHTML(lead.tier)}</span>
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
            ${renderFigurineChips(note.relatedFigurineIds)}
            ${compareBtnHTML}
          </div>
        </article>
      `;
    }

    meaningMount.innerHTML = `
      <div class="section-stack">
        <p class="section-lead">${escapeHTML(cm.intro)}</p>
        <div class="cards-grid cards-grid--2">${sectionCards}</div>
        ${postCanonicalHTML}
        <div class="meaning-subgrid">
          <div>
            <h3 class="section-heading">3D Print &amp; Reference-Only Leads (CC BY-NC / Unconfirmed)</h3>
            <ul class="source-list">${printLeads}</ul>
          </div>
          <div>
            <h3 class="section-heading">Archaeological &amp; Museum Sources</h3>
            <ul class="source-list">${sources}</ul>
          </div>
        </div>
      </div>
    `;

    bindFigurineChips(meaningMount);
    meaningMount.querySelectorAll('[data-compare-a][data-compare-b]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onCompareFigurines?.(btn.dataset.compareA, btn.dataset.compareB);
      });
    });
  }

  // --- Section 3: Afterlives / Inspired By ---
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
            alt="${escapeHTML(p.alt || p.caption || item.artist)}"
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

  function renderInspirationsGrid() {
    const grid = afterlivesMount?.querySelector('#inspirations-grid');
    if (!grid) return;

    const items = activeFilter === 'all'
      ? inspirations.items
      : inspirations.items.filter((item) => item.category === activeFilter);

    grid.innerHTML = items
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
              <div class="island-chips-row">${renderFigurineChips(item.relatedFigurineIds)}</div>
            </div>
          </article>
        `,
      )
      .join('');

    bindFigurineChips(grid);
  }

  function renderAfterlivesSection() {
    if (!afterlivesMount) return;

    const filters = inspirations.categories
      .map(
        (cat) => `
          <button
            type="button"
            class="filter-chip"
            data-filter-cat="${escapeHTML(cat.id)}"
            aria-pressed="${cat.id === activeFilter ? 'true' : 'false'}"
          >
            ${escapeHTML(cat.label)}
          </button>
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

    afterlivesMount.innerHTML = `
      <div class="section-stack">
        <div class="disclaimer-banner" role="note">
          <strong>Non-Archaeological Reception Wing</strong>
          ${escapeHTML(inspirations.disclaimer)}
        </div>
        <div class="filter-row" role="group" aria-label="Filter inspirations by category">
          ${filters}
        </div>
        <div id="inspirations-grid" class="cards-grid cards-grid--3"></div>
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

    afterlivesMount.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filterCat;
        afterlivesMount.querySelectorAll('[data-filter-cat]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.filterCat === activeFilter));
        });
        renderInspirationsGrid();
      });
    });

    renderInspirationsGrid();
  }

  renderIslandsSection();
  renderMeaningSection();
  renderAfterlivesSection();

  return { focusIsland };
}
