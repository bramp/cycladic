/* Floating comparison dock + side-by-side relative scale & anatomy modal (<dialog>) */

import { escapeHTML } from './data.js';
import { closeTopLayer, enhanceSwitches, setSwitchChecked, wireDialog } from './dialog.js';
import { getSilhouetteSVG } from './silhouettes.js';

export function initCompare({
  dockEl,
  modalDialog,
  figurineById,
  getPigment,
  setPigment,
  onStateChange,
}) {
  const dockThumb = dockEl.querySelector('#dock-thumb');
  const dockName = dockEl.querySelector('#dock-name');
  const dockCancel = dockEl.querySelector('#dock-cancel');

  const closeBtn = modalDialog.querySelector('#compare-close');
  const clearBtn = modalDialog.querySelector('#compare-clear');
  const pigmentInput = modalDialog.querySelector('#compare-pigment-switch');
  const selectA = modalDialog.querySelector('#cmp-select-a');
  const selectB = modalDialog.querySelector('#cmp-select-b');
  const swapBtn = modalDialog.querySelector('#cmp-swap');
  const rulerEl = modalDialog.querySelector('#cmp-ruler');
  const svgA = modalDialog.querySelector('#cmp-svg-a');
  const svgB = modalDialog.querySelector('#cmp-svg-b');
  const nameA = modalDialog.querySelector('#cmp-name-a');
  const nameB = modalDialog.querySelector('#cmp-name-b');
  const heightA = modalDialog.querySelector('#cmp-height-a');
  const heightB = modalDialog.querySelector('#cmp-height-b');
  const thA = modalDialog.querySelector('#cmp-th-a');
  const thB = modalDialog.querySelector('#cmp-th-b');
  const tbody = modalDialog.querySelector('#cmp-tbody');

  let pinnedId = null;
  let activePair = null;

  wireDialog(modalDialog, {
    onClose: () => clear(),
  });
  enhanceSwitches(modalDialog);

  if (selectA && selectB) {
    if (selectA.options.length === 0 || selectB.options.length === 0) {
      const optionsHTML = [...figurineById.values()]
        .map((fig) => `<option value="${escapeHTML(fig.id)}">${escapeHTML(fig.name)}</option>`)
        .join('');
      selectA.innerHTML = optionsHTML;
      selectB.innerHTML = optionsHTML;
    }
    selectA.addEventListener('change', () => {
      if (activePair) openModal(selectA.value, activePair[1].id);
    });
    selectB.addEventListener('change', () => {
      if (activePair) openModal(activePair[0].id, selectB.value);
    });
  }

  swapBtn?.addEventListener('click', () => {
    if (activePair) openModal(activePair[1].id, activePair[0].id);
  });

  function renderScaleStage() {
    if (!activePair) return;
    const [a, b] = activePair;
    const pigment = getPigment();
    const maxCm = Math.max(50, Math.ceil(Math.max(a.typicalHeightCm, b.typicalHeightCm) / 10) * 10);
    const maxPx = 235;
    const step = maxCm <= 60 ? 10 : 20;

    const ticks = [];
    for (let cm = maxCm; cm >= 0; cm -= step) {
      ticks.push(`<div class="ruler-tick"><span>${cm}</span></div>`);
    }
    rulerEl.innerHTML = ticks.join('');

    const hA = Math.max(54, (a.typicalHeightCm / maxCm) * maxPx);
    const hB = Math.max(54, (b.typicalHeightCm / maxCm) * maxPx);

    svgA.innerHTML = getSilhouetteSVG(a.id, { pigment, style: `height:${hA}px;width:auto;` });
    svgB.innerHTML = getSilhouetteSVG(b.id, { pigment, style: `height:${hB}px;width:auto;` });
  }

  function pin(fig) {
    if (!fig) return;
    pinnedId = fig.id;
    dockThumb.innerHTML = getSilhouetteSVG(fig.id);
    dockName.textContent = fig.name;
    dockEl.classList.add('is-open');
    onStateChange?.(pinnedId);
  }

  function clear() {
    pinnedId = null;
    activePair = null;
    dockEl.classList.remove('is-open');
    onStateChange?.(null);
  }

  function openModal(idA, idB) {
    const a = figurineById.get(idA);
    const b = figurineById.get(idB);
    if (!a || !b) return;
    activePair = [a, b];

    if (selectA) selectA.value = a.id;
    if (selectB) selectB.value = b.id;

    setSwitchChecked(pigmentInput, getPigment());
    renderScaleStage();

    nameA.textContent = a.name;
    heightA.textContent = `Typical: ${a.typicalHeightCm} cm (${a.heightRange})`;
    nameB.textContent = b.name;
    heightB.textContent = `Typical: ${b.typicalHeightCm} cm (${b.heightRange})`;

    thA.textContent = a.name;
    thB.textContent = b.name;

    const rows = [
      ['Period', a.period, b.period],
      ['Typical Height', `${a.typicalHeightCm} cm (${a.heightRange})`, `${b.typicalHeightCm} cm (${b.heightRange})`],
      ['Findspot', a.findspot, b.findspot],
      ['Head Shape', a.headShape, b.headShape],
      ['Arms', a.arms, b.arms],
      ['Posture', a.posture, b.posture],
      ['Abstraction', a.abstraction, b.abstraction],
    ];

    tbody.innerHTML = rows
      .map(
        ([label, va, vb]) => `
          <tr>
            <td class="trait-col">${escapeHTML(label)}</td>
            <td>${escapeHTML(va)}</td>
            <td>${escapeHTML(vb)}</td>
          </tr>
        `,
      )
      .join('');

    if (!modalDialog.open) {
      modalDialog.showModal();
    }
  }

  pigmentInput.addEventListener('change', () => {
    setPigment(pigmentInput.checked);
    renderScaleStage();
  });

  dockCancel.addEventListener('click', clear);
  closeBtn.addEventListener('click', () => closeTopLayer(modalDialog));
  clearBtn.addEventListener('click', () => {
    closeTopLayer(modalDialog);
    clear();
  });

  return {
    getPinnedId: () => pinnedId,
    pin,
    clear,
    openModal,
    syncPigment(checked) {
      setSwitchChecked(pigmentInput, checked);
      if (modalDialog.open) renderScaleStage();
    },
  };
}
