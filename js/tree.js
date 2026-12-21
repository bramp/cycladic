/* Unified evolutionary family tree renderer & dynamic SVG lineage connectors */

import { escapeHTML } from './data.js';
import { getSilhouetteSVG } from './silhouettes.js';

function tierDotClass(tier) {
  if (tier === 'museum-direct') return 'tier-dot--museum-direct';
  if (tier === 'verified-cc-scan') return 'tier-dot--verified-cc-scan';
  return 'tier-dot--placeholder';
}

function tierShortTitle(tier) {
  if (tier === 'museum-direct') return 'Museum-direct lead';
  if (tier === 'verified-cc-scan') return 'Verified / CC scan lead';
  return 'Placeholder / 2D-only';
}

function renderNodeHTML(fig) {
  const specialCls = fig.isSpecial ? ' tree-node--special' : '';
  const thumb = fig.thumbnail
    ? `<img class="node-photo" src="${escapeHTML(fig.thumbnail)}" alt="" loading="lazy" decoding="async" />`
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
          <span class="node-height" title="${escapeHTML(tierShortTitle(fig.provenanceTier))}">
            <span class="tier-dot ${tierDotClass(fig.provenanceTier)}" aria-hidden="true"></span>
            Avg. ${escapeHTML(fig.typicalHeightCm)} cm
          </span>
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
        <strong>${escapeHTML(period.footerRight)}</strong>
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

  // EC III / Decline band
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

export function initTree({ canvas, atlas, figurineById, onNodeClick }) {
  const sectionsHTML = atlas.periods
    .map((period, idx) => {
      const divider = idx > 0 && period.style !== 'transition-band' ? '<div class="era-divider"></div>' : '';
      return divider + renderPeriodSection(period, figurineById);
    })
    .join('');

  canvas.innerHTML = `<svg id="lineage-svg" class="lineage-svg" aria-hidden="true"></svg>${sectionsHTML}`;

  const svg = canvas.querySelector('#lineage-svg');

  function highlightLineage(activeId) {
    const fig = figurineById.get(activeId);
    if (!fig) return;
    const related = new Set([activeId, ...(fig.parentIds || []), ...(fig.children || [])]);

    canvas.querySelectorAll('[data-node-id]').forEach((el) => {
      const id = el.dataset.nodeId;
      el.classList.toggle('is-dimmed', !related.has(id));
      el.classList.toggle('is-related', related.has(id) && id !== activeId);
    });

    svg.querySelectorAll('.lineage-path').forEach((path) => {
      const connected = path.dataset.from === activeId || path.dataset.to === activeId;
      if (connected) {
        path.setAttribute('stroke', path.dataset.special === 'true' ? '#2C5E7A' : '#B85A43');
        path.setAttribute('stroke-width', '2.8');
        path.style.opacity = '1';
      } else {
        path.style.opacity = '0.16';
      }
    });
  }

  function clearLineageHighlight() {
    canvas.querySelectorAll('[data-node-id]').forEach((el) => {
      el.classList.remove('is-dimmed', 'is-related');
    });
    svg.querySelectorAll('.lineage-path').forEach((path) => {
      path.setAttribute('stroke', path.dataset.special === 'true' ? '#88AFC4' : '#CBC3B6');
      path.setAttribute('stroke-width', '1.7');
      path.style.opacity = '0.85';
    });
  }

  function drawConnectors() {
    const cRect = canvas.getBoundingClientRect();
    if (cRect.width === 0 || cRect.height === 0) return;
    svg.setAttribute('viewBox', `0 0 ${cRect.width} ${cRect.height}`);

    let paths = '';
    atlas.figurines.forEach((fig) => {
      const fromEl = canvas.querySelector(`[data-node-id="${fig.id}"]`);
      if (!fromEl) return;
      const fRect = fromEl.getBoundingClientRect();

      (fig.children || []).forEach((childId) => {
        const toEl = canvas.querySelector(`[data-node-id="${childId}"]`);
        const child = figurineById.get(childId);
        if (!toEl || !child) return;
        const tRect = toEl.getBoundingClientRect();
        const isSpecial = Boolean(child.isSpecial);

        const x1 = fRect.left + fRect.width / 2 - cRect.left;
        const y1 = fRect.bottom - cRect.top;
        const x2 = tRect.left + tRect.width / 2 - cRect.left;
        const y2 = tRect.top - cRect.top;

        let d = '';
        if (isSpecial) {
          const sx = Math.min(fRect.right - 26, fRect.left + fRect.width * 0.78) - cRect.left;
          const sy = fRect.bottom - cRect.top;
          const cy = sy + (y2 - sy) * 0.5;
          d = `M ${sx} ${sy} C ${sx} ${cy}, ${x2} ${cy - 24}, ${x2} ${y2}`;
        } else {
          const midY = y1 + (y2 - y1) * 0.5;
          d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
        }

        paths += `
          <path
            class="lineage-path"
            data-from="${escapeHTML(fig.id)}"
            data-to="${escapeHTML(childId)}"
            data-special="${isSpecial}"
            d="${d}"
            fill="none"
            stroke="${isSpecial ? '#88AFC4' : '#CBC3B6'}"
            stroke-width="1.7"
            ${isSpecial ? 'stroke-dasharray="5 5"' : ''}
            opacity="0.85"
          />
        `;
      });
    });

    svg.innerHTML = paths;
  }

  canvas.querySelectorAll('[data-node-id]').forEach((btn) => {
    const id = btn.dataset.nodeId;
    btn.addEventListener('mouseenter', () => highlightLineage(id));
    btn.addEventListener('mouseleave', clearLineageHighlight);
    btn.addEventListener('focus', () => highlightLineage(id));
    btn.addEventListener('blur', clearLineageHighlight);
    btn.addEventListener('click', () => onNodeClick(id));
  });

  const ro = new ResizeObserver(() => requestAnimationFrame(drawConnectors));
  ro.observe(canvas);
  window.addEventListener('resize', () => requestAnimationFrame(drawConnectors));
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => requestAnimationFrame(drawConnectors));
  }
  requestAnimationFrame(() => requestAnimationFrame(drawConnectors));

  return {
    redraw: drawConnectors,
    setCompareHighlight(pinnedId) {
      canvas.querySelectorAll('[data-node-id]').forEach((btn) => {
        const isCandidate = Boolean(pinnedId) && btn.dataset.nodeId !== pinnedId;
        btn.classList.toggle('compare-selectable', isCandidate);
        const action = btn.querySelector('.node-action');
        if (action) {
          action.textContent = isCandidate ? 'Compare +' : 'Inspect →';
        }
      });
    },
  };
}
