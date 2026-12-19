/* Context Drawer (<dialog>): Geography & Islands, Context & Meaning, Afterlives / Inspired By */

import { escapeHTML } from './data.js';
import { closeTopLayer, wireDialog } from './dialog.js';

export function initContextDrawer({
  dialog,
  atlas,
  islands,
  inspirations,
  figurineById,
  onSelectFigurine,
}) {
  const closeBtn = dialog.querySelector('#context-drawer-close');
  const tablist = dialog.querySelector('#context-tablist');
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = new Map([
    ['islands', dialog.querySelector('#panel-islands')],
    ['meaning', dialog.querySelector('#panel-meaning')],
    ['inspirations', dialog.querySelector('#panel-inspirations')],
  ]);

  let activeTabKey = 'islands';
  let activeFilter = 'all';

  wireDialog(dialog);
  closeBtn.addEventListener('click', () => closeTopLayer(dialog));

  function selectTab(key, { focusTab = false } = {}) {
    if (!panels.has(key)) return;
    activeTabKey = key;

    tabs.forEach((tab) => {
      const selected = tab.dataset.tabKey === key;
      tab.setAttribute('aria-selected', String(selected));
      tab.toggleAttribute('focusgroupstart', selected);
      tab.tabIndex = selected ? 0 : -1;
      if (selected) {
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        if (focusTab) tab.focus();
      }
    });

    panels.forEach((panel, pKey) => {
      const selected = pKey === key;
      if (selected) {
        panel.removeAttribute('hidden');
        panel.setAttribute('tabindex', '0');
      } else {
        panel.hidden = 'until-found';
        panel.removeAttribute('tabindex');
      }
    });
  }

  // Wire tab clicks, arrow keys, and find-in-page beforematch
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectTab(tab.dataset.tabKey));
    tab.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        selectTab(tabs[nextIdx].dataset.tabKey, { focusTab: true });
      }
    });
  });

  panels.forEach((panel, key) => {
    panel.addEventListener('beforematch', () => selectTab(key));
  });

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
        const id = btn.dataset.jumpFigurine;
        closeTopLayer(dialog);
        onSelectFigurine(id);
      });
    });
  }

  // --- Panel 1: Geography & Islands ---
  function renderIslandsPanel() {
    const inner = panels.get('islands').querySelector('.tabpanel-inner');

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

    inner.innerHTML = `
      <div class="map-frame">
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
      <div class="cards-grid cards-grid--2">${cards}</div>
    `;

    inner.querySelectorAll('[data-map-island]').forEach((pin) => {
      const activate = () => highlightIsland(pin.dataset.mapIsland, { scroll: true });
      pin.addEventListener('click', activate);
      pin.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });

    bindFigurineChips(inner);
  }

  function highlightIsland(islandId, { scroll = false } = {}) {
    const panel = panels.get('islands');
    panel.querySelectorAll('[data-map-island]').forEach((pin) => {
      pin.classList.toggle('is-active', pin.dataset.mapIsland === islandId);
    });
    panel.querySelectorAll('[data-island-card]').forEach((card) => {
      const match = card.dataset.islandCard === islandId;
      card.classList.toggle('is-highlighted', match);
      if (match && scroll) {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  // --- Panel 2: Context & Meaning ---
  function renderMeaningPanel() {
    const inner = panels.get('meaning').querySelector('.tabpanel-inner');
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

    inner.innerHTML = `
      <p class="drawer-notes">${escapeHTML(cm.intro)}</p>
      <div class="cards-grid cards-grid--2">${sectionCards}</div>
      <div>
        <h3 class="section-heading">3D Print &amp; Reference-Only Leads (CC BY-NC / Unconfirmed)</h3>
        <ul class="source-list">${printLeads}</ul>
      </div>
      <div>
        <h3 class="section-heading">Archaeological &amp; Museum Sources</h3>
        <ul class="source-list">${sources}</ul>
      </div>
    `;
  }

  // --- Panel 3: Afterlives / Inspired By ---
  function renderInspirationsGrid() {
    const grid = panels.get('inspirations').querySelector('#inspirations-grid');
    const items = activeFilter === 'all'
      ? inspirations.items
      : inspirations.items.filter((item) => item.category === activeFilter);

    grid.innerHTML = items
      .map(
        (item) => `
          <article class="info-card" data-inspiration-cat="${escapeHTML(item.category)}">
            <span class="tag-badge tag-badge--${escapeHTML(item.category)}">${escapeHTML(item.categoryLabel)}</span>
            <h3 class="info-card-title">${escapeHTML(item.artist)}</h3>
            <div class="info-card-sub">${escapeHTML(item.works)} · ${escapeHTML(item.year)}</div>
            <p class="info-card-body">${escapeHTML(item.summary)}</p>
            <div class="info-card-meta"><strong>Medium:</strong> ${escapeHTML(item.medium)}</div>
            <div class="info-card-meta">${escapeHTML(item.note)}</div>
            <div class="island-chips-row">${renderFigurineChips(item.relatedFigurineIds)}</div>
          </article>
        `,
      )
      .join('');

    bindFigurineChips(grid);
  }

  function renderInspirationsPanel() {
    const inner = panels.get('inspirations').querySelector('.tabpanel-inner');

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

    inner.innerHTML = `
      <div class="disclaimer-banner" role="note">
        <strong>Non-Archaeological Reception Wing</strong>
        ${escapeHTML(inspirations.disclaimer)}
      </div>
      <div class="filter-row" role="group" aria-label="Filter inspirations by category">
        ${filters}
      </div>
      <div id="inspirations-grid" class="cards-grid cards-grid--2"></div>
      <div class="meta-card">
        <h3 class="section-heading" style="margin:0;">Discovery Queries &amp; Platforms</h3>
        <div class="query-pills">${queries}</div>
        <p class="meta-note">Platforms: ${escapeHTML((inspirations.discoveryPlatforms || []).join(' · '))}</p>
      </div>
      <div>
        <h3 class="section-heading">Reception &amp; Modern Art Sources</h3>
        <ul class="source-list">${sources}</ul>
      </div>
    `;

    inner.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filterCat;
        inner.querySelectorAll('[data-filter-cat]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.filterCat === activeFilter));
        });
        renderInspirationsGrid();
      });
    });

    renderInspirationsGrid();
  }

  renderIslandsPanel();
  renderMeaningPanel();
  renderInspirationsPanel();

  return {
    open(tabKey = 'islands', { islandId = null } = {}) {
      selectTab(tabKey);
      if (!dialog.open) {
        dialog.showModal();
      }
      if (tabKey === 'islands' && islandId) {
        requestAnimationFrame(() => highlightIsland(islandId, { scroll: true }));
      }
    },
    getActiveTab: () => activeTabKey,
  };
}
