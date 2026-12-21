/* Zero-dependency local visual crop editor for Cycladic Figurines Atlas photos.
 *
 * Reads raw originals from .cache/photos-raw/<slug>.img, lets you visually drag/resize
 * each photo's crop box, saves normalized bounds to scripts/photo-crops.json, and
 * regenerates assets/img/photos/<slug>.webp immediately via ImageMagick.
 *
 * Usage:
 *   node scripts/crop-editor.mjs
 *   PORT=4180 node scripts/crop-editor.mjs
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  META_CACHE,
  OUT_DIR,
  PHOTOS,
  RAW_DIR,
  getImageSize,
  loadCrops,
  normalizeCrop,
  optimizeFromRaw,
  saveCrops,
} from './fetch-photos.mjs';

const PORT = Number(process.env.PORT || 4173);
const HOST = '127.0.0.1';
const VALID_SLUGS = new Set(PHOTOS.map((p) => p.slug));

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function detectImageMime(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(12);
  fs.readSync(fd, buf, 0, 12, 0);
  fs.closeSync(fd);
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return 'application/octet-stream';
}

const EDITOR_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cycladic Photo Crop Editor</title>
  <style>
    :root {
      --alabaster: #F7F5F0;
      --marble: #EFECE6;
      --slate: #1C232B;
      --muted: #5A636E;
      --cinnabar: #B85A43;
      --azurite: #2C5E7A;
      --hairline: #DCD6CA;
      --stage-bg: #3D4142;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      height: 100dvh;
      display: grid;
      grid-template-columns: 270px 1fr 290px;
      background: var(--alabaster);
      color: var(--slate);
      font: 14px/1.45 Inter, system-ui, -apple-system, sans-serif;
      overflow: hidden;
    }
    aside, .inspector {
      background: var(--alabaster);
      border-right: 1px solid var(--hairline);
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .inspector { border-right: 0; border-left: 1px solid var(--hairline); padding: 16px; gap: 16px; overflow-y: auto; }
    .panel-head {
      padding: 14px 16px;
      border-bottom: 1px solid var(--hairline);
      background: var(--marble);
    }
    .panel-head h1 {
      margin: 0;
      font: 600 18px/1.1 Georgia, serif;
    }
    .panel-head p { margin: 4px 0 0; font-size: 11px; color: var(--muted); }
    .list { flex: 1; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
    .item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 8px;
      border-radius: 10px;
      border: 1px solid transparent;
      background: transparent;
      color: inherit;
      text-align: left;
      cursor: pointer;
      width: 100%;
    }
    .item:hover { background: var(--marble); }
    .item.active { background: #fff; border-color: var(--cinnabar); }
    .item img {
      width: 34px; height: 42px; object-fit: cover; border-radius: 6px;
      background: #4E5152; flex-shrink: 0;
    }
    .item-meta { min-width: 0; flex: 1; }
    .item-slug { font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .item-sub { font-size: 11px; color: var(--muted); }
    .workspace {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      background: var(--stage-bg);
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 14px;
      background: var(--marble);
      border-bottom: 1px solid var(--hairline);
    }
    .toolbar-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .btn {
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid var(--hairline);
      background: #fff;
      color: var(--slate);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn:hover { border-color: var(--slate); }
    .btn.active { background: var(--slate); border-color: var(--slate); color: #fff; }
    .btn-primary { background: var(--cinnabar); border-color: var(--cinnabar); color: #fff; }
    .btn-primary:hover { background: #9E4A36; border-color: #9E4A36; }
    .btn:disabled { opacity: 0.45; cursor: default; }
    .canvas-wrap {
      flex: 1;
      display: grid;
      place-items: center;
      padding: 20px;
      min-height: 0;
      overflow: hidden;
    }
    .stage {
      position: relative;
      display: inline-block;
      line-height: 0;
      user-select: none;
      touch-action: none;
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
    }
    .stage img {
      display: block;
      max-width: calc(100vw - 610px);
      max-height: calc(100dvh - 110px);
      width: auto;
      height: auto;
      pointer-events: none;
    }
    .crop-box {
      position: absolute;
      border: 2px solid #fff;
      box-shadow: 0 0 0 9999px rgba(18, 22, 26, 0.62);
      cursor: move;
    }
    .crop-grid {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background:
        linear-gradient(to right, transparent 33.2%, rgba(255,255,255,0.28) 33.3%, transparent 33.6%, transparent 66.5%, rgba(255,255,255,0.28) 66.6%, transparent 66.9%),
        linear-gradient(to bottom, transparent 33.2%, rgba(255,255,255,0.28) 33.3%, transparent 33.6%, transparent 66.5%, rgba(255,255,255,0.28) 66.6%, transparent 66.9%);
    }
    .handle {
      position: absolute;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #fff;
      border: 2px solid var(--cinnabar);
      transform: translate(-50%, -50%);
    }
    .h-nw { left: 0; top: 0; cursor: nwse-resize; }
    .h-n  { left: 50%; top: 0; cursor: ns-resize; }
    .h-ne { left: 100%; top: 0; cursor: nesw-resize; }
    .h-e  { left: 100%; top: 50%; cursor: ew-resize; }
    .h-se { left: 100%; top: 100%; cursor: nwse-resize; }
    .h-s  { left: 50%; top: 100%; cursor: ns-resize; }
    .h-sw { left: 0; top: 100%; cursor: nesw-resize; }
    .h-w  { left: 0; top: 50%; cursor: ew-resize; }
    .section-title {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--muted);
      margin: 0 0 8px;
    }
    .coords-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .coord label { display: block; font-size: 11px; color: var(--muted); margin-bottom: 2px; }
    .coord input {
      width: 100%; padding: 6px 8px; border-radius: 8px;
      border: 1px solid var(--hairline); font: 12px ui-monospace, monospace;
      background: #fff; color: var(--slate);
    }
    .preview-card {
      background: var(--marble);
      border: 1px solid var(--hairline);
      border-radius: 12px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      align-items: center;
    }
    .preview-drawer {
      width: 100%;
      height: 190px;
      border-radius: 10px;
      background: radial-gradient(circle at 50% 38%, #6D7070 0%, #4E5152 100%);
      display: grid;
      place-items: center;
      overflow: hidden;
    }
    .preview-thumb {
      width: 62px;
      height: 80px;
      border-radius: 10px;
      background: radial-gradient(circle at 50% 38%, #6D7070 0%, #4E5152 100%);
      overflow: hidden;
      border: 1px solid rgba(28,35,43,0.18);
    }
    .preview-crop { position: relative; overflow: hidden; }
    .preview-crop img { position: absolute; max-width: none; max-height: none; display: block; }
    .status { font-size: 12px; color: var(--azurite); min-height: 18px; }
    .status.error { color: var(--cinnabar); }
    .empty { color: #EFECE6; padding: 24px; text-align: center; max-width: 420px; line-height: 1.6; }
    .empty code { background: rgba(255,255,255,0.14); padding: 2px 6px; border-radius: 4px; }
  </style>
</head>
<body>
  <aside>
    <div class="panel-head">
      <h1>Crop Editor</h1>
      <p>Saves to <code>scripts/photo-crops.json</code></p>
    </div>
    <div id="photo-list" class="list"></div>
  </aside>

  <main class="workspace">
    <div class="toolbar">
      <div class="toolbar-group">
        <button id="prev-btn" class="btn" type="button">← Prev</button>
        <strong id="active-slug" style="font-size:12px;padding:0 6px;">Loading…</strong>
        <button id="next-btn" class="btn" type="button">Next →</button>
      </div>
      <div class="toolbar-group" aria-label="Aspect ratio presets">
        <button class="btn active" data-aspect="free" type="button">Free</button>
        <button class="btn" data-aspect="0.75" type="button">3:4</button>
        <button class="btn" data-aspect="0.6667" type="button">2:3</button>
        <button class="btn" data-aspect="1" type="button">1:1</button>
      </div>
      <div class="toolbar-group">
        <button id="center-btn" class="btn" type="button">Center</button>
        <button id="full-btn" class="btn" type="button">Full</button>
        <button id="reset-btn" class="btn" type="button">Reset</button>
        <button id="save-btn" class="btn btn-primary" type="button">Save &amp; Optimize</button>
      </div>
    </div>
    <div class="canvas-wrap" id="canvas-wrap">
      <div class="stage" id="stage" hidden>
        <img id="raw-img" alt="Original museum photograph" draggable="false" />
        <div class="crop-box" id="crop-box">
          <div class="crop-grid"></div>
          <div class="handle h-nw" data-handle="nw"></div>
          <div class="handle h-n" data-handle="n"></div>
          <div class="handle h-ne" data-handle="ne"></div>
          <div class="handle h-e" data-handle="e"></div>
          <div class="handle h-se" data-handle="se"></div>
          <div class="handle h-s" data-handle="s"></div>
          <div class="handle h-sw" data-handle="sw"></div>
          <div class="handle h-w" data-handle="w"></div>
        </div>
      </div>
      <div class="empty" id="missing-raw" hidden>
        Raw original not found in <code>.cache/photos-raw/</code>.<br />
        Run <code>node scripts/fetch-photos.mjs</code> first to download source originals.
      </div>
    </div>
  </main>

  <section class="inspector">
    <div>
      <h2 class="section-title">Selected Photo</h2>
      <div id="info-title" style="font-weight:600;font-size:13px;"></div>
      <div id="info-dims" style="font-size:11px;color:var(--muted);margin-top:2px;"></div>
    </div>

    <div>
      <h2 class="section-title">Crop Box (% of original)</h2>
      <div class="coords-grid">
        <div class="coord"><label for="in-x">Left (x)</label><input id="in-x" type="number" step="0.5" min="0" max="98" /></div>
        <div class="coord"><label for="in-y">Top (y)</label><input id="in-y" type="number" step="0.5" min="0" max="98" /></div>
        <div class="coord"><label for="in-w">Width (w)</label><input id="in-w" type="number" step="0.5" min="2" max="100" /></div>
        <div class="coord"><label for="in-h">Height (h)</label><input id="in-h" type="number" step="0.5" min="2" max="100" /></div>
      </div>
    </div>

    <div class="preview-card">
      <div class="section-title" style="margin:0;align-self:flex-start;">Live Preview</div>
      <div class="preview-drawer"><div id="prev-drawer-crop" class="preview-crop"><img id="prev-drawer-img" alt="" /></div></div>
      <div style="display:flex;align-items:center;gap:10px;width:100%;">
        <div class="preview-thumb"><div id="prev-thumb-crop" class="preview-crop" style="width:62px;height:80px;"><img id="prev-thumb-img" alt="" /></div></div>
        <div style="font-size:11px;color:var(--muted);">Tree card thumbnail (object-fit: cover) &amp; Specimen Drawer preview.</div>
      </div>
    </div>

    <div id="status" class="status"></div>
    <div style="font-size:11px;color:var(--muted);margin-top:auto;">
      Shortcuts: <strong>⌘/Ctrl+S</strong> save · <strong>[ / ]</strong> prev/next photo.
    </div>
  </section>

  <script type="module">
    const listEl = document.getElementById('photo-list');
    const stage = document.getElementById('stage');
    const rawImg = document.getElementById('raw-img');
    const missingRaw = document.getElementById('missing-raw');
    const cropBox = document.getElementById('crop-box');
    const activeSlugEl = document.getElementById('active-slug');
    const infoTitleEl = document.getElementById('info-title');
    const infoDimsEl = document.getElementById('info-dims');
    const statusEl = document.getElementById('status');
    const saveBtn = document.getElementById('save-btn');
    const inX = document.getElementById('in-x');
    const inY = document.getElementById('in-y');
    const inW = document.getElementById('in-w');
    const inH = document.getElementById('in-h');
    const prevDrawerCrop = document.getElementById('prev-drawer-crop');
    const prevDrawerImg = document.getElementById('prev-drawer-img');
    const prevThumbImg = document.getElementById('prev-thumb-img');

    let photos = [];
    let activeIdx = 0;
    let crop = { x: 0, y: 0, w: 1, h: 1 };
    let aspect = null;
    let drag = null;

    const round3 = (n) => Math.round(n * 1000) / 1000;
    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

    function setStatus(msg, isError = false) {
      statusEl.textContent = msg;
      statusEl.classList.toggle('error', isError);
    }

    function renderList() {
      listEl.innerHTML = photos.map((p, idx) => \`
        <button type="button" class="item \${idx === activeIdx ? 'active' : ''}" data-idx="\${idx}">
          <img src="/out/\${p.slug}?v=\${p.cacheBust || 0}" alt="" loading="lazy" />
          <div class="item-meta">
            <div class="item-slug">\${p.slug}</div>
            <div class="item-sub">\${p.hasRaw ? \`\${p.rawWidth}×\${p.rawHeight}\` : 'no raw'} · \${p.outKb} KB</div>
          </div>
        </button>
      \`).join('');
      listEl.querySelectorAll('.item').forEach((btn) => {
        btn.addEventListener('click', () => selectPhoto(Number(btn.dataset.idx)));
      });
    }

    function updatePreviews() {
      const p = photos[activeIdx];
      if (!p || !p.hasRaw || !rawImg.naturalWidth) return;
      const cw = rawImg.naturalWidth * crop.w;
      const ch = rawImg.naturalHeight * crop.h;

      // Drawer fit inside 240x180
      const dScale = Math.min(240 / cw, 178 / ch);
      const dw = cw * dScale;
      const dh = ch * dScale;
      prevDrawerCrop.style.width = dw + 'px';
      prevDrawerCrop.style.height = dh + 'px';
      prevDrawerImg.style.width = (rawImg.naturalWidth * dScale) + 'px';
      prevDrawerImg.style.height = (rawImg.naturalHeight * dScale) + 'px';
      prevDrawerImg.style.left = (-crop.x * rawImg.naturalWidth * dScale) + 'px';
      prevDrawerImg.style.top = (-crop.y * rawImg.naturalHeight * dScale) + 'px';

      // Tree thumb cover inside 62x80
      const tScale = Math.max(62 / cw, 80 / ch);
      const tx = -crop.x * rawImg.naturalWidth * tScale + (62 - cw * tScale) / 2;
      const ty = -crop.y * rawImg.naturalHeight * tScale + (80 - ch * tScale) * 0.12;
      prevThumbImg.style.width = (rawImg.naturalWidth * tScale) + 'px';
      prevThumbImg.style.height = (rawImg.naturalHeight * tScale) + 'px';
      prevThumbImg.style.left = tx + 'px';
      prevThumbImg.style.top = ty + 'px';
    }

    function renderBox() {
      cropBox.style.left = (crop.x * 100) + '%';
      cropBox.style.top = (crop.y * 100) + '%';
      cropBox.style.width = (crop.w * 100) + '%';
      cropBox.style.height = (crop.h * 100) + '%';
      inX.value = (crop.x * 100).toFixed(1);
      inY.value = (crop.y * 100).toFixed(1);
      inW.value = (crop.w * 100).toFixed(1);
      inH.value = (crop.h * 100).toFixed(1);
      updatePreviews();
    }

    function selectPhoto(idx) {
      activeIdx = (idx + photos.length) % photos.length;
      const p = photos[activeIdx];
      crop = { ...p.crop };
      activeSlugEl.textContent = \`\${activeIdx + 1}/\${photos.length} · \${p.slug}\`;
      infoTitleEl.textContent = p.title || p.slug;
      infoDimsEl.textContent = p.hasRaw
        ? \`Original: \${p.rawWidth}×\${p.rawHeight}px · WebP: \${p.outKb} KB · \${p.license}\`
        : 'Original missing in .cache/photos-raw/';
      setStatus('');
      renderList();

      if (!p.hasRaw) {
        stage.hidden = true;
        missingRaw.hidden = false;
        saveBtn.disabled = true;
        return;
      }
      stage.hidden = false;
      missingRaw.hidden = true;
      saveBtn.disabled = false;
      const src = '/raw/' + p.slug;
      rawImg.src = src;
      prevDrawerImg.src = src;
      prevThumbImg.src = src;
      renderBox();
    }

    rawImg.addEventListener('load', updatePreviews);

    function applyAspect(mode) {
      aspect = mode === 'free' ? null : Number(mode);
      document.querySelectorAll('[data-aspect]').forEach((b) => {
        b.classList.toggle('active', b.dataset.aspect === mode);
      });
      if (aspect && rawImg.naturalWidth) {
        const imgAspect = rawImg.naturalWidth / rawImg.naturalHeight;
        const normAspect = aspect / imgAspect;
        let w = crop.w;
        let h = w / normAspect;
        if (h > 1) { h = 1; w = h * normAspect; }
        if (w > 1) { w = 1; h = w / normAspect; }
        crop.x = clamp(crop.x + (crop.w - w) / 2, 0, 1 - w);
        crop.y = clamp(crop.y + (crop.h - h) / 2, 0, 1 - h);
        crop.w = round3(w);
        crop.h = round3(h);
        renderBox();
      }
    }

    document.querySelectorAll('[data-aspect]').forEach((btn) => {
      btn.addEventListener('click', () => applyAspect(btn.dataset.aspect));
    });

    cropBox.addEventListener('pointerdown', (e) => {
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const handle = e.target.dataset.handle || 'move';
      drag = {
        handle,
        startX: e.clientX,
        startY: e.clientY,
        rect,
        start: { ...crop },
      };
      cropBox.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    cropBox.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.startX) / drag.rect.width;
      const dy = (e.clientY - drag.startY) / drag.rect.height;
      const s = drag.start;
      let { x, y, w, h } = s;

      if (drag.handle === 'move') {
        x = clamp(s.x + dx, 0, 1 - s.w);
        y = clamp(s.y + dy, 0, 1 - s.h);
      } else {
        if (drag.handle.includes('e')) w = clamp(s.w + dx, 0.04, 1 - s.x);
        if (drag.handle.includes('s')) h = clamp(s.h + dy, 0.04, 1 - s.y);
        if (drag.handle.includes('w')) {
          const nx = clamp(s.x + dx, 0, s.x + s.w - 0.04);
          w = s.w - (nx - s.x);
          x = nx;
        }
        if (drag.handle.includes('n')) {
          const ny = clamp(s.y + dy, 0, s.y + s.h - 0.04);
          h = s.h - (ny - s.y);
          y = ny;
        }
        if (aspect && rawImg.naturalWidth) {
          const normAspect = aspect / (rawImg.naturalWidth / rawImg.naturalHeight);
          h = w / normAspect;
          if (y + h > 1) { h = 1 - y; w = h * normAspect; }
        }
      }

      crop = { x: round3(x), y: round3(y), w: round3(w), h: round3(h) };
      renderBox();
    });

    cropBox.addEventListener('pointerup', () => { drag = null; });
    cropBox.addEventListener('pointercancel', () => { drag = null; });

    for (const [el, key] of [[inX, 'x'], [inY, 'y'], [inW, 'w'], [inH, 'h']]) {
      el.addEventListener('input', () => {
        const val = clamp((Number(el.value) || 0) / 100, 0, 1);
        crop[key] = round3(val);
        if (crop.x + crop.w > 1) crop.w = round3(1 - crop.x);
        if (crop.y + crop.h > 1) crop.h = round3(1 - crop.y);
        renderBox();
      });
    }

    document.getElementById('center-btn').addEventListener('click', () => {
      crop.x = round3((1 - crop.w) / 2);
      crop.y = round3((1 - crop.h) / 2);
      renderBox();
    });
    document.getElementById('full-btn').addEventListener('click', () => {
      crop = { x: 0, y: 0, w: 1, h: 1 };
      renderBox();
    });
    document.getElementById('reset-btn').addEventListener('click', () => {
      crop = { ...photos[activeIdx].crop };
      renderBox();
    });
    document.getElementById('prev-btn').addEventListener('click', () => selectPhoto(activeIdx - 1));
    document.getElementById('next-btn').addEventListener('click', () => selectPhoto(activeIdx + 1));

    async function saveCurrent() {
      const p = photos[activeIdx];
      if (!p || !p.hasRaw) return;
      saveBtn.disabled = true;
      setStatus('Saving & optimizing WebP…');
      try {
        const res = await fetch('/api/crop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: p.slug, crop }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Save failed');
        p.crop = data.crop;
        p.outKb = (data.sizeBytes / 1024).toFixed(1);
        p.cacheBust = Date.now();
        infoDimsEl.textContent = \`Original: \${p.rawWidth}×\${p.rawHeight}px · WebP: \${p.outKb} KB · \${p.license}\`;
        renderList();
        setStatus(\`Saved \${p.slug}.webp (\${p.outKb} KB)\`);
      } catch (err) {
        setStatus(err.message, true);
      } finally {
        saveBtn.disabled = false;
      }
    }

    saveBtn.addEventListener('click', saveCurrent);
    window.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveCurrent();
      } else if (e.target.tagName !== 'INPUT' && e.key === '[') {
        selectPhoto(activeIdx - 1);
      } else if (e.target.tagName !== 'INPUT' && e.key === ']') {
        selectPhoto(activeIdx + 1);
      }
    });

    const res = await fetch('/api/photos');
    photos = await res.json();
    selectPhoto(0);
  </script>
</body>
</html>`;

export function createCropServer() {
  return http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    if (req.method === 'GET' && urlPath === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(EDITOR_HTML);
      return;
    }

    if (req.method === 'GET' && urlPath === '/api/photos') {
      const crops = loadCrops();
      const meta = fs.existsSync(META_CACHE)
        ? JSON.parse(fs.readFileSync(META_CACHE, 'utf8'))
        : {};

      const list = PHOTOS.map((p) => {
        const rawFile = path.join(RAW_DIR, `${p.slug}.img`);
        const outFile = path.join(OUT_DIR, `${p.slug}.webp`);
        const hasRaw = fs.existsSync(rawFile);
        const dims = hasRaw ? getImageSize(rawFile) : { w: 0, h: 0 };
        const outKb = fs.existsSync(outFile) ? (fs.statSync(outFile).size / 1024).toFixed(1) : '0.0';
        return {
          slug: p.slug,
          title: meta[p.slug]?.title || p.title || p.slug,
          license: meta[p.slug]?.license || '',
          hasRaw,
          rawWidth: dims.w,
          rawHeight: dims.h,
          outKb,
          crop: normalizeCrop(crops[p.slug]),
        };
      });
      sendJson(res, 200, list);
      return;
    }

    if (req.method === 'GET' && urlPath.startsWith('/raw/')) {
      const slug = urlPath.slice('/raw/'.length);
      if (!VALID_SLUGS.has(slug)) {
        res.writeHead(404);
        res.end('Unknown slug');
        return;
      }
      const rawFile = path.join(RAW_DIR, `${slug}.img`);
      if (!fs.existsSync(rawFile)) {
        res.writeHead(404);
        res.end('Missing cached raw original');
        return;
      }
      res.writeHead(200, {
        'Content-Type': detectImageMime(rawFile),
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(rawFile).pipe(res);
      return;
    }

    if (req.method === 'GET' && urlPath.startsWith('/out/')) {
      const slug = urlPath.slice('/out/'.length);
      if (!VALID_SLUGS.has(slug)) {
        res.writeHead(404);
        res.end('Unknown slug');
        return;
      }
      const outFile = path.join(OUT_DIR, `${slug}.webp`);
      if (!fs.existsSync(outFile)) {
        res.writeHead(404);
        res.end('Missing optimized webp');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'image/webp',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(outFile).pipe(res);
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/crop') {
      try {
        const body = JSON.parse(await readBody(req));
        const { slug } = body;
        if (!VALID_SLUGS.has(slug)) {
          sendJson(res, 400, { error: `Unknown photo slug: ${slug}` });
          return;
        }
        const rawFile = path.join(RAW_DIR, `${slug}.img`);
        const outFile = path.join(OUT_DIR, `${slug}.webp`);
        if (!fs.existsSync(rawFile)) {
          sendJson(res, 404, { error: 'Raw original missing; run node scripts/fetch-photos.mjs first' });
          return;
        }
        const crop = normalizeCrop(body.crop);
        const crops = loadCrops();
        crops[slug] = crop;
        saveCrops(crops);
        const { size } = optimizeFromRaw(rawFile, outFile, crop);
        sendJson(res, 200, { ok: true, slug, crop, sizeBytes: size });
      } catch (err) {
        sendJson(res, 500, { error: err.message });
      }
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = createCropServer();
  server.listen(PORT, HOST, () => {
    console.log(`Cycladic Photo Crop Editor running at http://${HOST}:${PORT}/`);
    console.log('Drag/resize the box, click "Save & Optimize" (or Cmd/Ctrl+S). Press Ctrl+C to stop.');
  });
}
