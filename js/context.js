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

    const mapPins = islands.islands
      .map((isl) => {
        const fill = isl.isSubsite ? '#B85A43' : '#EFECE6';
        const stroke = isl.isSubsite ? '#1C232B' : '#2C5E7A';
        const labelDy = isl.id === 'phylakopi' ? -15 : isl.id === 'melos' ? isl.radius + 16 : isl.radius + 15;
        return `
          <g class="map-pin" data-map-island="${escapeHTML(isl.id)}" tabindex="0" role="button" aria-label="Highlight ${escapeHTML(isl.name)}">
            <circle class="pin-body" cx="${isl.mapX}" cy="${isl.mapY}" r="${isl.radius}" fill="${fill}" stroke="${stroke}" stroke-width="${isl.isSubsite ? 1.5 : 1.8}" />
            <text x="${isl.mapX}" y="${isl.mapY + labelDy}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="600" fill="#1C232B">${escapeHTML(isl.name)}</text>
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
          <svg viewBox="${escapeHTML(islands.mapViewBox || '0 0 520 360')}" class="islands-map-svg" role="img" aria-label="Schematic map of the Cycladic islands">
            <g fill="none" stroke="rgba(44, 94, 122, 0.14)" stroke-width="1" stroke-dasharray="4 6">
              <circle cx="290" cy="195" r="95" />
              <circle cx="290" cy="195" r="158" />
            </g>
            <text x="18" y="26" font-family="Inter, system-ui, sans-serif" font-size="9.5" letter-spacing="2" fill="#2C5E7A" font-weight="600">AEGEAN SEA · CYCLADIC ARCHIPELAGO</text>
            <line x1="124" y1="258" x2="102" y2="274" stroke="#B85A43" stroke-width="1" stroke-dasharray="2 2"/>
            ${mapPins}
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

    const photoCreditItems = [];
    for (const fig of atlas.figurines || []) {
      for (const item of fig.media || []) {
        if (item.type !== 'photo') continue;
        const licEl = item.licenseUrl
          ? `<a class="photo-license-badge" href="${escapeHTML(item.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.license)}</a>`
          : `<span class="photo-license-badge">${escapeHTML(item.license)}</span>`;
        photoCreditItems.push(`
          <li>
            <div>
              <strong>${escapeHTML(fig.name)}</strong> — ${escapeHTML(item.specimenTitle || item.label)}
              <div class="info-card-sub">${escapeHTML([item.museum, item.accession, item.photographer].filter(Boolean).join(' · '))}</div>
            </div>
            <div class="photo-credit-actions">
              ${licEl}
              <a class="ext-link" href="${escapeHTML(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a>
            </div>
          </li>
        `);
      }
    }

    meaningMount.innerHTML = `
      <div class="section-stack">
        <p class="section-lead">${escapeHTML(cm.intro)}</p>
        <div class="cards-grid cards-grid--2">${sectionCards}</div>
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
        <div>
          <h3 class="section-heading">Photograph Credits &amp; Open Licenses (${photoCreditItems.length} Self-Hosted Images)</h3>
          <ul id="photo-credits" class="source-list photo-credits-list">${photoCreditItems.join('')}</ul>
        </div>
      </div>
    `;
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

    const afterlifePhotoCredits = inspirations.items
      .filter((item) => item.photo)
      .map((item) => {
        const p = item.photo;
        return `
          <li>
            <div>
              <strong>${escapeHTML(item.artist)}</strong> — ${escapeHTML(p.caption || item.works)}
              <div class="info-card-sub">${escapeHTML(p.credit)}</div>
            </div>
            <div class="photo-credit-actions">
              ${renderLicenseBadge(p.license, p.licenseUrl)}
              <a class="ext-link" href="${escapeHTML(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(p.sourceLabel || 'Source')} ↗</a>
            </div>
          </li>
        `;
      });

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
        <div>
          <h3 class="section-heading">Afterlives Image Credits &amp; Permissions (${afterlifePhotoCredits.length} Self-Hosted Images)</h3>
          <ul id="afterlives-photo-credits" class="source-list photo-credits-list">${afterlifePhotoCredits.join('')}</ul>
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
