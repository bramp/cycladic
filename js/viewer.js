/* Multi-media viewer for Specimen Drawer: procedural 3D canvas, <model-viewer> GLB, iframe / archive, and 2D plates */

import { escapeHTML } from './data.js';
import { getLoftSlices, getSilhouetteSVG } from './silhouettes.js';

const MODEL_VIEWER_CDN = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js';
let modelViewerLoadPromise = null;

function ensureModelViewer() {
  if (customElements.get('model-viewer')) return Promise.resolve();
  if (modelViewerLoadPromise) return modelViewerLoadPromise;
  modelViewerLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = MODEL_VIEWER_CDN;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load <model-viewer> module.'));
    document.head.appendChild(script);
  });
  return modelViewerLoadPromise;
}

export function createMediaViewer({ stageEl, captionEl, pigmentRowEl }) {
  let rafId = null;
  let activeSpecimen = null;
  let isPigmentOn = false;
  let rotY = 0.28;
  let rotX = 0.06;
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let pointerBound = false;
  let activeCanvas = null;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    activeCanvas = null;
  }

  function bindGlobalPointerListeners() {
    if (pointerBound) return;
    pointerBound = true;
    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      rotY += (e.clientX - lastX) * 0.012;
      rotX = Math.max(-0.55, Math.min(0.55, rotX + (e.clientY - lastY) * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('mouseup', () => {
      isDragging = false;
    });
    window.addEventListener('touchmove', (e) => {
      if (!isDragging || !e.touches[0]) return;
      rotY += (e.touches[0].clientX - lastX) * 0.012;
      rotX = Math.max(-0.55, Math.min(0.55, rotX + (e.touches[0].clientY - lastY) * 0.008));
      lastX = e.touches[0].clientX;
      lastY = e.touches[0].clientY;
    }, { passive: true });
    window.addEventListener('touchend', () => {
      isDragging = false;
    });
  }

  function project3D(x, y, z, cx, cy) {
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const fov = 420;
    const scale = fov / (fov + z2 + 120);
    return { x: cx + x1 * scale, y: cy + y2 * scale, z: z2 };
  }

  function renderProceduralFrame() {
    if (!activeCanvas || !activeSpecimen) return;
    const ctx = activeCanvas.getContext('2d');
    if (!ctx) return;

    const rect = activeCanvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (activeCanvas.width !== targetW || activeCanvas.height !== targetH) {
        activeCanvas.width = targetW;
        activeCanvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      if (!isDragging && !prefersReducedMotion.matches) {
        rotY += 0.0045;
      }

      const cx = w / 2;
      const cy = h / 2 + 10;

      // Pedestal shadow
      ctx.fillStyle = 'rgba(28, 35, 43, 0.08)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 118, 48, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      const slices = getLoftSlices(activeSpecimen.id);
      const segs = 16;
      const quads = [];

      for (let i = 0; i < slices.length - 1; i += 1) {
        const [y0, rx0, rz0] = slices[i];
        const [y1, rx1, rz1] = slices[i + 1];
        for (let j = 0; j < segs; j += 1) {
          const a0 = (j / segs) * Math.PI * 2;
          const a1 = ((j + 1) / segs) * Math.PI * 2;
          const p0 = project3D(Math.cos(a0) * rx0, y0, Math.sin(a0) * rz0, cx, cy);
          const p1 = project3D(Math.cos(a1) * rx0, y0, Math.sin(a1) * rz0, cx, cy);
          const p2 = project3D(Math.cos(a1) * rx1, y1, Math.sin(a1) * rz1, cx, cy);
          const p3 = project3D(Math.cos(a0) * rx1, y1, Math.sin(a0) * rz1, cx, cy);

          const midA = (a0 + a1) / 2 + rotY;
          const light = Math.max(0.22, Math.cos(midA - 0.55) * 0.48 + 0.62);
          quads.push({
            pts: [p0, p1, p2, p3],
            light,
            avgZ: (p0.z + p1.z + p2.z + p3.z) / 4,
            sliceIdx: i,
            segIdx: j,
          });
        }
      }

      quads.sort((a, b) => b.avgZ - a.avgZ);

      quads.forEach(({ pts, light, sliceIdx, segIdx }) => {
        const r = Math.min(255, Math.round(212 + light * 38));
        const g = Math.min(255, Math.round(206 + light * 36));
        const b = Math.min(255, Math.round(194 + light * 34));

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[2].x, pts[2].y);
        ctx.lineTo(pts[3].x, pts[3].y);
        ctx.closePath();

        const isFront = Math.sin(((segIdx + 0.5) / segs) * Math.PI * 2) > 0.45;
        if (isPigmentOn && sliceIdx === 0 && isFront) {
          ctx.fillStyle = `rgba(44, 94, 122, ${0.62 + light * 0.3})`;
        } else if (isPigmentOn && sliceIdx === 1 && (segIdx === 3 || segIdx === 5)) {
          ctx.fillStyle = '#B85A43';
        } else if (
          isPigmentOn &&
          sliceIdx === 3 &&
          isFront &&
          activeSpecimen.id !== 'violin' &&
          activeSpecimen.id !== 'neolithic-precursors'
        ) {
          ctx.fillStyle = `rgba(184, 90, 67, ${0.26 + light * 0.25})`;
        } else {
          ctx.fillStyle = `rgb(${r},${g},${b})`;
        }

        ctx.fill();
        ctx.strokeStyle = 'rgba(28, 35, 43, 0.045)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      });

      if (
        activeSpecimen.id !== 'violin' &&
        activeSpecimen.id !== 'phylakopi' &&
        activeSpecimen.id !== 'ayia-irini' &&
        activeSpecimen.id !== 'neolithic-precursors' &&
        Math.cos(rotY) > -0.2
      ) {
        const nt = project3D(0, -96, 13, cx, cy);
        const nb = project3D(0, -80, 15, cx, cy);
        ctx.beginPath();
        ctx.moveTo(nt.x, nt.y);
        ctx.lineTo(nb.x, nb.y);
        ctx.strokeStyle = isPigmentOn ? '#B85A43' : 'rgba(28, 35, 43, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (isPigmentOn) {
        ctx.fillStyle = '#B85A43';
        ctx.font = '500 11px "Inter", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(activeSpecimen.pigmentNote, cx, h - 12);
      }
    }

    rafId = requestAnimationFrame(renderProceduralFrame);
  }

  function mountProcedural(specimen) {
    stopLoop();
    bindGlobalPointerListeners();
    activeSpecimen = specimen;
    rotY = 0.28;
    rotX = 0.06;

    stageEl.innerHTML = `
      <canvas id="viewer-3d" class="viewer-canvas" aria-label="Interactive 3D marble study of ${escapeHTML(specimen.name)}"></canvas>
      <div class="viewer-pill" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 12a8 8 0 0114.93-4M20 12a8 8 0 01-14.93 4"/>
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 4v4h-4M5 20v-4h4"/>
        </svg>
        Drag to rotate 3D
      </div>
      <button type="button" class="viewer-reset" id="btn-reset-3d">Reset</button>
    `;

    activeCanvas = stageEl.querySelector('#viewer-3d');
    const resetBtn = stageEl.querySelector('#btn-reset-3d');

    activeCanvas.addEventListener('mousedown', (e) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    activeCanvas.addEventListener('touchstart', (e) => {
      if (e.touches[0]) {
        isDragging = true;
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
      }
    }, { passive: true });
    resetBtn.addEventListener('click', () => {
      rotY = 0.28;
      rotX = 0.06;
    });

    if (pigmentRowEl) pigmentRowEl.hidden = false;
    rafId = requestAnimationFrame(renderProceduralFrame);
  }

  function mountPhoto(specimen, item) {
    stopLoop();
    if (pigmentRowEl) pigmentRowEl.hidden = true;
    const creditParts = [item.museum, item.accession].filter(Boolean).join(' · ');
    const artist = item.photographer ? `Photo: ${item.photographer}` : '';
    const licenseBadge = item.licenseUrl
      ? `<a class="photo-license-badge" href="${escapeHTML(item.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.license)}</a>`
      : `<span class="photo-license-badge">${escapeHTML(item.license)}</span>`;
    const sourceLink = item.sourceUrl
      ? `<a class="ext-link" href="${escapeHTML(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a>`
      : '';
    const captionBlock = item.caption
      ? `<p class="viewer-photo-caption">${escapeHTML(item.caption)}</p>`
      : '';

    stageEl.innerHTML = `
      <div class="viewer-photo">
        <img
          src="${escapeHTML(item.url)}"
          alt="${escapeHTML(item.specimenTitle || specimen.name)}"
          loading="eager"
          decoding="async"
        />
      </div>
      ${captionBlock}
      <div class="photo-credit-bar">
        <div class="photo-credit-text">
          <strong>${escapeHTML(creditParts)}</strong>
          ${artist ? `<span>${escapeHTML(artist)}</span>` : ''}
        </div>
        <div class="photo-credit-actions">
          ${licenseBadge}
          ${sourceLink}
        </div>
      </div>
    `;
  }

  function mountImage(specimen, item) {
    stopLoop();
    if (pigmentRowEl) pigmentRowEl.hidden = true;
    stageEl.innerHTML = `
      <div class="viewer-plate">
        <img
          src="${escapeHTML(item.url)}"
          alt="${escapeHTML(item.caption || `${specimen.name} archival plate`)}"
          loading="lazy"
        />
      </div>
    `;
  }

  function mountArchiveOrIframe(specimen, item) {
    stopLoop();
    if (pigmentRowEl) pigmentRowEl.hidden = true;

    if (item.embeddable && (item.embedUrl || item.url)) {
      const targetUrl = item.embedUrl || item.url;
      stageEl.innerHTML = `
        <div class="viewer-iframe-wrap">
          <iframe
            src="${escapeHTML(targetUrl)}"
            title="${escapeHTML(item.label)} — ${escapeHTML(specimen.name)}"
            loading="lazy"
            allow="autoplay; fullscreen; xr-spatial-tracking"
          ></iframe>
        </div>
      `;
      return;
    }

    const tierLabel = specimen.provenanceTier || 'placeholder/2D-only';
    const badgeMod = tierLabel === 'museum-direct' ? 'museum-direct' : tierLabel === 'verified-cc-scan' ? 'verified-cc-scan' : 'placeholder';

    stageEl.innerHTML = `
      <div class="viewer-archive-card">
        ${getSilhouetteSVG(specimen.id, { pigment: isPigmentOn })}
        <span class="tier-badge tier-badge--${badgeMod}">${escapeHTML(tierLabel)}</span>
        <h3>${escapeHTML(item.label)}</h3>
        <p>${escapeHTML(item.caption || specimen.archiveNotes || 'External museum or Sketchfab viewer entry. Opened externally to preserve museum frame boundaries.')}</p>
        <a
          class="btn btn-azurite"
          href="${escapeHTML(item.sourceUrl || item.url || specimen.sourceUrl)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open External 3D Viewer ↗
        </a>
      </div>
    `;
  }

  async function mountGLB(specimen, item) {
    stopLoop();
    if (pigmentRowEl) pigmentRowEl.hidden = true;
    stageEl.innerHTML = `
      <div class="viewer-model-wrap">
        <p class="viewer-caption">Loading <code>&lt;model-viewer&gt;</code> for ${escapeHTML(item.label)}…</p>
      </div>
    `;

    try {
      await ensureModelViewer();
      stageEl.innerHTML = `
        <div class="viewer-model-wrap">
          <model-viewer
            src="${escapeHTML(item.url)}"
            alt="3D scan of ${escapeHTML(specimen.name)}"
            camera-controls
            auto-rotate
            shadow-intensity="1"
            exposure="1"
            interaction-prompt="auto"
          ></model-viewer>
        </div>
      `;
      const mv = stageEl.querySelector('model-viewer');
      mv?.addEventListener('error', () => {
        captionEl.textContent = `Could not load ${item.url}. Showing procedural fallback.`;
        mountProcedural(specimen);
      });
    } catch {
      captionEl.textContent = `Could not initialize <model-viewer> offline. Showing procedural fallback.`;
      mountProcedural(specimen);
    }
  }

  return {
    showMedia(specimen, item) {
      activeSpecimen = specimen;
      const isPhoto = item.type === 'photo' && item.url;
      if (captionEl) {
        if (isPhoto) {
          captionEl.textContent = '';
          captionEl.hidden = true;
        } else {
          captionEl.textContent = item.caption || '';
          captionEl.hidden = !item.caption;
        }
      }
      if (isPhoto) {
        mountPhoto(specimen, item);
      } else if (item.type === 'glb' && item.url) {
        mountGLB(specimen, item);
      } else if (item.type === 'image' && item.url) {
        mountImage(specimen, item);
      } else if (item.type === 'iframe') {
        mountArchiveOrIframe(specimen, item);
      } else {
        mountProcedural(specimen);
      }
    },
    setPigment(enabled) {
      isPigmentOn = Boolean(enabled);
    },
    stop: stopLoop,
  };
}
