/* Multi-media viewer for Specimen Modal: museum photos & lazy-loaded <model-viewer> GLB scans */

import { escapeHTML } from './data.js';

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

function hasWebGL() {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch {
    return false;
  }
}

function renderCaptionAndCreditHTML(item) {
  const isPhoto = item.type === 'photo';
  const creditParts = isPhoto
    ? [item.museum, item.accession].filter(Boolean).join(' · ')
    : item.credit || item.label || '';
  const artist = isPhoto && item.photographer ? `Photo: ${item.photographer}` : '';
  const licenseBadge = item.license
    ? item.licenseUrl
      ? `<a class="photo-license-badge" href="${escapeHTML(item.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.license)}</a>`
      : `<span class="photo-license-badge">${escapeHTML(item.license)}</span>`
    : '';
  const sourceLink = item.sourceUrl
    ? `<a class="ext-link" href="${escapeHTML(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a>`
    : '';
  const captionBlock = item.caption
    ? `<p class="viewer-photo-caption">${escapeHTML(item.caption)}</p>`
    : '';

  return `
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

export function createMediaViewer({ stageEl }) {
  let activeSpecimen = null;
  let activeItem = null;

  function showStatusMessage(message, item = null) {
    stageEl.innerHTML = `
      <div class="viewer-model-wrap">
        <p class="viewer-caption">${escapeHTML(message)}</p>
      </div>
      ${item ? renderCaptionAndCreditHTML(item) : ''}
    `;
  }

  function mountPhoto(specimen, item) {
    stageEl.innerHTML = `
      <div class="viewer-photo">
        <img
          src="${escapeHTML(item.url)}"
          alt="${escapeHTML(item.specimenTitle || specimen.name)}"
          loading="eager"
          decoding="async"
        />
      </div>
      ${renderCaptionAndCreditHTML(item)}
    `;
  }

  async function mountGLB(specimen, item) {
    if (!hasWebGL()) {
      showStatusMessage('WebGL is unavailable in this browser, so this 3D scan cannot be displayed.', item);
      return;
    }

    showStatusMessage(`Loading 3D scan: ${item.label}…`, item);

    try {
      await ensureModelViewer();
      if (activeSpecimen !== specimen || activeItem !== item) return;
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
        ${renderCaptionAndCreditHTML(item)}
      `;
      const mv = stageEl.querySelector('model-viewer');
      mv?.addEventListener('error', () => {
        if (activeSpecimen !== specimen || activeItem !== item) return;
        showStatusMessage(`Could not load 3D scan (${item.label}).`, item);
      });
    } catch {
      if (activeSpecimen !== specimen || activeItem !== item) return;
      showStatusMessage('Could not initialize the 3D viewer offline.', item);
    }
  }

  return {
    showMedia(specimen, item) {
      activeSpecimen = specimen;
      activeItem = item;
      if (!item) {
        stageEl.innerHTML = '';
        return;
      }

      if (item.type === 'photo' && item.url) {
        mountPhoto(specimen, item);
      } else if (item.type === 'glb' && item.url) {
        mountGLB(specimen, item);
      }
    },
    stop() {
      activeSpecimen = null;
      activeItem = null;
    },
  };
}
