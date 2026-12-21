/* Specimen slide-over drawer (<dialog>) with media switcher and compare trigger */

import { escapeHTML } from './data.js';
import { closeTopLayer, wireDialog } from './dialog.js';
import { createMediaViewer } from './viewer.js';

export function initSpecimenDrawer({
  dialog,
  figurineById,
  islandById,
  onStartCompare,
  onOpenIsland,
}) {
  const eraEl = dialog.querySelector('#drawer-era');
  const titleEl = dialog.querySelector('#drawer-title');
  const closeBtn = dialog.querySelector('#drawer-close');
  const mediaTabsEl = dialog.querySelector('#drawer-media-tabs');
  const stageEl = dialog.querySelector('#drawer-viewer-stage');
  const navBarEl = dialog.querySelector('#drawer-viewer-nav');
  const prevBtn = dialog.querySelector('#drawer-media-prev');
  const nextBtn = dialog.querySelector('#drawer-media-next');
  const counterEl = dialog.querySelector('#drawer-media-counter');
  const specsEl = dialog.querySelector('#drawer-specs');
  const notesEl = dialog.querySelector('#drawer-notes');
  const traitsEl = dialog.querySelector('#drawer-traits');
  const compareBtn = dialog.querySelector('#btn-start-compare');

  let currentSpecimen = null;
  let activeMediaIndex = 0;

  function stepMedia(delta) {
    const media = currentSpecimen?.media || [];
    if (media.length <= 1) return;
    selectMedia((activeMediaIndex + delta + media.length) % media.length);
  }

  const viewer = createMediaViewer({ stageEl });

  wireDialog(dialog, {
    onClose: () => viewer.stop(),
  });

  closeBtn.addEventListener('click', () => closeTopLayer(dialog));
  prevBtn?.addEventListener('click', () => stepMedia(-1));
  nextBtn?.addEventListener('click', () => stepMedia(1));

  dialog.addEventListener('keydown', (e) => {
    if (!dialog.open) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.getAttribute?.('role') === 'tab') return;
    e.preventDefault();
    stepMedia(e.key === 'ArrowLeft' ? -1 : 1);
  });

  compareBtn.addEventListener('click', () => {
    if (!currentSpecimen) return;
    const specimen = currentSpecimen;
    closeTopLayer(dialog);
    onStartCompare(specimen);
  });

  function selectMedia(index) {
    if (!currentSpecimen) return;
    const media = currentSpecimen.media || [];
    activeMediaIndex = Math.max(0, Math.min(index, media.length - 1));
    const item = media[activeMediaIndex];

    const tabButtons = [...mediaTabsEl.querySelectorAll('[role="tab"]')];
    tabButtons.forEach((btn, idx) => {
      const selected = idx === activeMediaIndex;
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
      if (selected) {
        btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });

    viewer.showMedia(currentSpecimen, item);
    if (navBarEl) navBarEl.hidden = media.length <= 1;
    if (counterEl && item) {
      counterEl.textContent = `${activeMediaIndex + 1} / ${media.length} · ${item.label}`;
    }
  }

  function renderMediaTabs(media) {
    mediaTabsEl.innerHTML = media
      .map(
        (item, idx) => `
          <button
            type="button"
            role="tab"
            class="tab-btn tab-btn--compact"
            id="media-tab-${idx}"
            aria-selected="${idx === 0 ? 'true' : 'false'}"
            tabindex="${idx === 0 ? '0' : '-1'}"
            data-media-idx="${idx}"
            data-media-type="${escapeHTML(item.type)}"
          >
            ${escapeHTML(item.label)}
          </button>
        `,
      )
      .join('');

    mediaTabsEl.querySelectorAll('[data-media-idx]').forEach((btn) => {
      btn.addEventListener('click', () => selectMedia(Number(btn.dataset.mediaIdx)));
      btn.addEventListener('keydown', (e) => {
        const buttons = [...mediaTabsEl.querySelectorAll('[role="tab"]')];
        const i = buttons.indexOf(btn);
        let next = -1;
        if (e.key === 'ArrowRight') next = (i + 1) % buttons.length;
        else if (e.key === 'ArrowLeft') next = (i - 1 + buttons.length) % buttons.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = buttons.length - 1;
        if (next >= 0) {
          e.preventDefault();
          buttons[next].focus();
          selectMedia(next);
        }
      });
    });
  }

  function renderFindspotHTML(findspot, islandIds) {
    const candidates = (islandIds || [])
      .map((islandId) => islandById.get(islandId))
      .filter(Boolean)
      .sort((a, b) => b.name.length - a.name.length);

    if (candidates.length === 0) {
      return { html: escapeHTML(findspot), unmatchedChips: '' };
    }

    const byLowerName = new Map(candidates.map((isl) => [isl.name.toLowerCase(), isl]));
    const escapedPattern = candidates
      .map((isl) => isl.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');
    const re = new RegExp(`\\b(${escapedPattern})\\b`, 'gi');

    const matchedIds = new Set();
    let html = '';
    let lastIndex = 0;
    let match;
    while ((match = re.exec(findspot)) !== null) {
      const isl = byLowerName.get(match[0].toLowerCase());
      html += escapeHTML(findspot.slice(lastIndex, match.index));
      if (isl) {
        matchedIds.add(isl.id);
        html += `<button type="button" class="island-inline-link" data-open-island="${escapeHTML(isl.id)}">${escapeHTML(match[0])} ↗</button>`;
      } else {
        html += escapeHTML(match[0]);
      }
      lastIndex = match.index + match[0].length;
    }
    html += escapeHTML(findspot.slice(lastIndex));

    const unmatchedChips = (islandIds || [])
      .filter((islandId) => !matchedIds.has(islandId))
      .map((islandId) => {
        const isl = islandById.get(islandId);
        if (!isl) return '';
        return `<button type="button" class="island-chip" data-open-island="${escapeHTML(isl.id)}">${escapeHTML(isl.name)} ↗</button>`;
      })
      .join('');

    return { html, unmatchedChips };
  }

  function open(id) {
    const fig = figurineById.get(id);
    if (!fig) return;
    currentSpecimen = fig;

    eraEl.textContent = fig.period.includes(fig.dates) ? fig.period : `${fig.period} · ${fig.dates}`;
    titleEl.textContent = `${fig.name} — ${fig.subtitle}`;
    notesEl.textContent = fig.evolutionNotes;

    const findspotView = renderFindspotHTML(fig.findspot, fig.islandIds);

    specsEl.innerHTML = `
      <div class="spec-card">
        <div class="spec-label">Period</div>
        <div class="spec-value">${escapeHTML(fig.period)}</div>
      </div>
      <div class="spec-card">
        <div class="spec-label">Typical Height</div>
        <div class="spec-value">${escapeHTML(fig.typicalHeightCm)} cm (${escapeHTML(fig.heightRange)})</div>
      </div>
      <div class="spec-card">
        <div class="spec-label">Primary Findspot</div>
        <div class="spec-value">${findspotView.html}</div>
        ${findspotView.unmatchedChips ? `<div class="island-chips-row">${findspotView.unmatchedChips}</div>` : ''}
      </div>
      <div class="spec-card">
        <div class="spec-label">Material</div>
        <div class="spec-value">${escapeHTML(fig.material)}</div>
      </div>
    `;

    specsEl.querySelectorAll('[data-open-island]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const islandId = chip.dataset.openIsland;
        closeTopLayer(dialog);
        onOpenIsland(islandId);
      });
    });

    traitsEl.innerHTML = (fig.traits || [])
      .map((t) => `<li>${escapeHTML(t)}</li>`)
      .join('');

    renderMediaTabs(fig.media || []);

    if (!dialog.open) {
      dialog.showModal();
    }
    selectMedia(0);
  }

  return { open };
}
