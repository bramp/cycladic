/* Specimen slide-over drawer (<dialog>) with media switcher, metadata card, and compare trigger */

import { escapeHTML } from './data.js';
import { closeTopLayer, enhanceSwitches, setSwitchChecked, wireDialog } from './dialog.js';
import { createMediaViewer } from './viewer.js';

function badgeModifier(tier) {
  if (tier === 'museum-direct') return 'museum-direct';
  if (tier === 'verified-cc-scan') return 'verified-cc-scan';
  return 'placeholder';
}

export function initSpecimenDrawer({
  dialog,
  figurineById,
  islandById,
  archiveHubs,
  getPigment,
  setPigment,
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
  const captionEl = dialog.querySelector('#drawer-viewer-caption');
  const pigmentRowEl = dialog.querySelector('#drawer-pigment-row');
  const pigmentInput = dialog.querySelector('#drawer-pigment-switch');
  const specsEl = dialog.querySelector('#drawer-specs');
  const notesEl = dialog.querySelector('#drawer-notes');
  const traitsEl = dialog.querySelector('#drawer-traits');
  const metaCardEl = dialog.querySelector('#drawer-meta-card');
  const compareBtn = dialog.querySelector('#btn-start-compare');

  let currentSpecimen = null;
  let activeMediaIndex = 0;

  function stepMedia(delta) {
    const media = currentSpecimen?.media || [];
    if (media.length <= 1) return;
    selectMedia((activeMediaIndex + delta + media.length) % media.length);
  }

  const viewer = createMediaViewer({ stageEl, captionEl, pigmentRowEl });

  wireDialog(dialog, {
    onClose: () => viewer.stop(),
  });
  enhanceSwitches(dialog);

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

  pigmentInput.addEventListener('change', () => {
    const checked = pigmentInput.checked;
    setPigment(checked);
    viewer.setPigment(checked);
  });

  compareBtn.addEventListener('click', () => {
    if (!currentSpecimen) return;
    const specimen = currentSpecimen;
    closeTopLayer(dialog);
    onStartCompare(specimen);
  });

  function renderMetaCard(fig, activeItem) {
    const mod = badgeModifier(fig.provenanceTier);
    const license = activeItem?.license || fig.license || 'Verify on listing';
    const poly = activeItem?.polycount || fig.polycount || 'N/A';
    const sourceUrl = activeItem?.sourceUrl || activeItem?.url || fig.sourceUrl;
    const verifiedText = fig.verified ? 'Verified Lead' : (fig.verificationLabel || 'Needs Verification');

    const hubLinks = (archiveHubs || [])
      .slice(0, 3)
      .map(
        (hub) =>
          `<a class="ext-link" href="${escapeHTML(hub.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(hub.label.replace(/ \(.*\)$/, ''))} ↗</a>`,
      )
      .join('');

    const museumCredit = activeItem?.type === 'photo'
      ? [activeItem.museum, activeItem.accession, activeItem.photographer].filter(Boolean).join(' · ')
      : '';

    metaCardEl.innerHTML = `
      <div class="meta-card-head">
        <h2 class="section-heading" style="margin:0;">Source, License &amp; Provenance</h2>
        <span class="tier-badge tier-badge--${mod}">${escapeHTML(fig.provenanceTier)}</span>
      </div>
      <div class="meta-grid">
        <div>
          <span class="meta-key">License Status</span>
          <span class="meta-val">${escapeHTML(license)}</span>
        </div>
        <div>
          <span class="meta-key">Verification</span>
          <span class="meta-val">${escapeHTML(verifiedText)}</span>
        </div>
        <div>
          <span class="meta-key">${activeItem?.type === 'photo' ? 'Photo Credit' : 'Polycount / Target'}</span>
          <span class="meta-val">${escapeHTML(activeItem?.type === 'photo' ? museumCredit : poly)}</span>
        </div>
        <div>
          <span class="meta-key">${activeItem?.type === 'photo' ? 'Active Asset' : 'Local .glb Asset'}</span>
          <span class="meta-val">${activeItem?.type === 'photo' ? escapeHTML(activeItem.url) : (fig.downloadUrl ? escapeHTML(fig.downloadUrl) : 'Not bundled (fallback active)')}</span>
        </div>
      </div>
      <p class="meta-note">${escapeHTML(fig.archiveNotes || '')}</p>
      <div class="meta-links">
        ${sourceUrl ? `<a class="ext-link" href="${escapeHTML(sourceUrl)}" target="_blank" rel="noopener noreferrer">Primary Source Link ↗</a>` : ''}
        ${hubLinks}
      </div>
    `;
  }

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

    viewer.setPigment(getPigment());
    viewer.showMedia(currentSpecimen, item);
    if (navBarEl) navBarEl.hidden = media.length <= 1;
    if (counterEl && item) {
      counterEl.textContent = `${activeMediaIndex + 1} / ${media.length} · ${item.label}`;
    }
    renderMetaCard(currentSpecimen, item);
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

    setSwitchChecked(pigmentInput, getPigment());
    renderMediaTabs(fig.media || []);

    if (!dialog.open) {
      dialog.showModal();
    }
    selectMedia(0);
  }

  return {
    open,
    syncPigment(checked) {
      setSwitchChecked(pigmentInput, checked);
      viewer.setPigment(checked);
    },
  };
}
