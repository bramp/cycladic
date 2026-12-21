/* Hydration for pre-rendered evolutionary family tree & dynamic SVG lineage connectors */

import { escapeHTML } from './data.js';

export function initTree({ canvas, figurines, figurineById, onNodeClick }) {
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
    figurines.forEach((fig) => {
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
