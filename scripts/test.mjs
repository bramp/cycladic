import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { buildSite } from './build.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const STATIC_ONLY = process.argv.includes('--static-only');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

async function runStaticAudit() {
  const readJSON = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  const atlas = readJSON('data/figurines.json');
  const islands = readJSON('data/islands.json');
  const inspirations = readJSON('data/inspirations.json');

  const figIds = new Set(atlas.figurines.map((f) => f.id));
  const islandIds = new Set(islands.islands.map((i) => i.id));
  const errors = [];

  for (const p of atlas.periods) {
    for (const id of p.nodeIds) {
      if (!figIds.has(id)) errors.push(`Period "${p.id}" references missing figurine "${id}"`);
    }
  }

  const MAX_PHOTO_BYTES = 500 * 1024;
  const MAX_MODEL_BYTES = 10 * 1024 * 1024;
  const referencedPhotos = new Set();
  let photoCount = 0;

  for (const f of atlas.figurines) {
    for (const pid of f.parentIds) {
      if (!figIds.has(pid)) errors.push(`Figurine "${f.id}" references missing parent "${pid}"`);
    }
    for (const cid of f.children) {
      if (!figIds.has(cid)) errors.push(`Figurine "${f.id}" references missing child "${cid}"`);
    }
    for (const iid of f.islandIds) {
      if (!islandIds.has(iid)) errors.push(`Figurine "${f.id}" references missing island "${iid}"`);
    }
    if (f.thumbnail && f.thumbnail.startsWith('./')) {
      const thumbPath = path.join(ROOT, f.thumbnail.slice(2));
      if (!fs.existsSync(thumbPath)) {
        errors.push(`Figurine "${f.id}" missing thumbnail "${f.thumbnail}"`);
      }
    }
    for (const m of f.media) {
      if ((m.type === 'image' || m.type === 'photo') && typeof m.url === 'string' && m.url.startsWith('./')) {
        const assetPath = path.join(ROOT, m.url.slice(2));
        if (!fs.existsSync(assetPath)) {
          errors.push(`Figurine "${f.id}" missing local media asset "${m.url}"`);
        } else if (m.type === 'photo') {
          referencedPhotos.add(path.basename(assetPath));
          const size = fs.statSync(assetPath).size;
          if (size > MAX_PHOTO_BYTES) {
            errors.push(`Figurine "${f.id}" photo "${m.url}" exceeds 500 KB (${size} bytes)`);
          }
        }
      }
      if (m.type === 'glb' && typeof m.url === 'string' && m.url.startsWith('./')) {
        const modelPath = path.join(ROOT, m.url.slice(2));
        if (!fs.existsSync(modelPath)) {
          errors.push(`Figurine "${f.id}" missing local .glb model "${m.url}"`);
        } else {
          const size = fs.statSync(modelPath).size;
          if (size > MAX_MODEL_BYTES) {
            errors.push(`Figurine "${f.id}" model "${m.url}" exceeds 10 MB (${size} bytes)`);
          }
        }
      }
      if (m.type === 'photo') {
        photoCount += 1;
        if (!m.museum || !m.license || !m.sourceUrl) {
          errors.push(`Figurine "${f.id}" photo "${m.label}" missing required attribution (museum/license/sourceUrl)`);
        }
      }
    }
  }

  for (const isl of islands.islands) {
    for (const fid of isl.linkedFigurineIds) {
      if (!figIds.has(fid)) errors.push(`Island "${isl.id}" references missing figurine "${fid}"`);
    }
  }

  const postCanonicalNote = atlas.contextAndMeaning?.postCanonicalNote;
  if (postCanonicalNote) {
    if (!Array.isArray(postCanonicalNote.factors) || postCanonicalNote.factors.length !== 4) {
      errors.push('contextAndMeaning.postCanonicalNote.factors must contain exactly 4 items');
    }
    for (const fid of postCanonicalNote.relatedFigurineIds || []) {
      if (!figIds.has(fid)) {
        errors.push(`postCanonicalNote.relatedFigurineIds references missing figurine "${fid}"`);
      }
    }
    for (const fid of postCanonicalNote.comparePair || []) {
      if (!figIds.has(fid)) {
        errors.push(`postCanonicalNote.comparePair references missing figurine "${fid}"`);
      }
    }
  }

  let inspirationPhotoCount = 0;
  for (const item of inspirations.items) {
    for (const fid of item.relatedFigurineIds) {
      if (!figIds.has(fid)) {
        errors.push(`Inspiration "${item.id}" references missing figurine "${fid}"`);
      }
    }
    if (item.photo) {
      inspirationPhotoCount += 1;
      const p = item.photo;
      if (typeof p.url === 'string' && p.url.startsWith('./')) {
        const assetPath = path.join(ROOT, p.url.slice(2));
        if (!fs.existsSync(assetPath)) {
          errors.push(`Inspiration "${item.id}" missing local photo asset "${p.url}"`);
        } else {
          referencedPhotos.add(path.basename(assetPath));
          const size = fs.statSync(assetPath).size;
          if (size > MAX_PHOTO_BYTES) {
            errors.push(`Inspiration "${item.id}" photo "${p.url}" exceeds 500 KB (${size} bytes)`);
          }
        }
      }
      if (!p.credit || !p.license || !p.sourceUrl) {
        errors.push(`Inspiration "${item.id}" photo missing required attribution (credit/license/sourceUrl)`);
      }
    }
  }

  const photosDir = path.join(ROOT, 'assets', 'img', 'photos');
  if (fs.existsSync(photosDir)) {
    for (const file of fs.readdirSync(photosDir)) {
      if (file.endsWith('.webp') && !referencedPhotos.has(file)) {
        errors.push(`Orphaned unreferenced photo in assets/img/photos/: ${file}`);
      }
    }
  }

  const requiredIconAssets = [
    'favicon.ico',
    'site.webmanifest',
    'assets/img/cycladic-head.svg',
    'assets/img/favicon-16.svg',
    'assets/img/favicon-32.svg',
    'assets/img/favicon-16x16.png',
    'assets/img/favicon-32x32.png',
    'assets/img/apple-touch-icon.png',
    'assets/img/icon-192.png',
    'assets/img/icon-512.png',
  ];
  for (const rel of requiredIconAssets) {
    if (!fs.existsSync(path.join(ROOT, rel))) {
      errors.push(`Missing required icon/manifest asset "${rel}"`);
    }
  }

  const manifestPath = path.join(ROOT, 'site.webmanifest');
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (typeof manifest.start_url === 'string' && manifest.start_url.startsWith('/')) {
        errors.push(`Root-absolute start_url in site.webmanifest: ${manifest.start_url}`);
      }
      for (const icon of manifest.icons || []) {
        if (typeof icon.src === 'string' && icon.src.startsWith('/')) {
          errors.push(`Root-absolute icon src in site.webmanifest: ${icon.src}`);
        } else if (typeof icon.src === 'string' && icon.src.startsWith('./')) {
          const iconPath = path.join(ROOT, icon.src.slice(2));
          if (!fs.existsSync(iconPath)) {
            errors.push(`site.webmanifest references missing icon "${icon.src}"`);
          }
        }
      }
    } catch (err) {
      errors.push(`Invalid JSON in site.webmanifest: ${err.message}`);
    }
  }

  const jsDir = path.join(ROOT, 'js');
  const dataDir = path.join(ROOT, 'data');
  const scanFiles = [
    'dist/index.html',
    'site.webmanifest',
    'styles/main.css',
    ...fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).map((f) => path.join('js', f)),
    ...fs.readdirSync(dataDir).filter((f) => f.endsWith('.json')).map((f) => path.join('data', f)),
  ];

  const rootAbsRe = /["'(\s]\/(data|assets|styles|js|favicon\.ico|site\.webmanifest)\/?/g;
  for (const rel of scanFiles) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) {
      errors.push(`Missing file for static audit: ${rel} — run \`node scripts/build.mjs\`.`);
      continue;
    }
    const text = fs.readFileSync(full, 'utf8');
    let match;
    while ((match = rootAbsRe.exec(text)) !== null) {
      errors.push(`Root-absolute path in ${rel}: ${match[0].trim()}`);
    }
  }

  const expected = await buildSite({ write: false });
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  const distCssPath = path.join(DIST_DIR, expected.cssFile);
  const distJsPath = path.join(DIST_DIR, expected.jsFile);
  const distFaviconPath = path.join(DIST_DIR, 'favicon.ico');
  const distManifestPath = path.join(DIST_DIR, 'site.webmanifest');

  for (const [label, p] of [
    ['dist/index.html', distIndexPath],
    [`dist/${expected.cssFile}`, distCssPath],
    [`dist/${expected.jsFile}`, distJsPath],
    ['dist/favicon.ico', distFaviconPath],
    ['dist/site.webmanifest', distManifestPath],
  ]) {
    if (!fs.existsSync(p)) {
      errors.push(`Missing built asset ${label} — run \`node scripts/build.mjs\`.`);
    }
  }

  if (fs.existsSync(distIndexPath)) {
    const existingIndex = fs.readFileSync(distIndexPath, 'utf8');
    if (existingIndex !== expected.html) {
      errors.push('dist/index.html is out of date with src/index.template.html and data/*.json — run `node scripts/build.mjs`.');
    }
    if (!existingIndex.includes('id="atlas-data"')) {
      errors.push('dist/index.html is missing embedded #atlas-data payload.');
    }
    if (!existingIndex.includes(`./${expected.cssFile}`)) {
      errors.push(`dist/index.html is missing reference to ./${expected.cssFile}.`);
    }
    if (!existingIndex.includes(`./${expected.jsFile}`)) {
      errors.push(`dist/index.html is missing reference to ./${expected.jsFile}.`);
    }
  }
  if (fs.existsSync(distCssPath) && !fs.readFileSync(distCssPath).equals(expected.cssBytes)) {
    errors.push(`dist/${expected.cssFile} does not match expected minified bundle — run \`node scripts/build.mjs\`.`);
  }
  if (fs.existsSync(distJsPath) && !fs.readFileSync(distJsPath).equals(expected.jsBytes)) {
    errors.push(`dist/${expected.jsFile} does not match expected minified bundle — run \`node scripts/build.mjs\`.`);
  }

  if (errors.length > 0) {
    console.error('STATIC AUDIT FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
    return false;
  }

  console.log(
    `STATIC AUDIT PASSED: ${atlas.figurines.length} figurines, ${photoCount} figurine photos, ` +
      `${inspirationPhotoCount} afterlife photos, ${atlas.periods.length} periods, ` +
      `${islands.islands.length} islands, ${inspirations.items.length} inspirations.`,
  );
  return true;
}

function findChrome() {
  return CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate)) || null;
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/cycladic-atlas') {
        res.writeHead(301, { Location: '/cycladic-atlas/' });
        res.end();
        return;
      }
      // Serve both root '/' and simulated GitHub Pages subpath '/cycladic-atlas/'
      let rel = urlPath.startsWith('/cycladic-atlas/')
        ? urlPath.slice('/cycladic-atlas'.length)
        : urlPath;
      if (rel === '/') rel = '/index.html';

      const filePath = path.join(DIST_DIR, path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, ''));
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found: ' + rel);
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function launchChrome(chromePath) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      chromePath,
      [
        '--headless=new',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--no-sandbox',
        '--remote-debugging-port=0',
        '--window-size=1280,900',
        'about:blank',
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );

    let stderr = '';
    const timer = setTimeout(() => reject(new Error('Chrome DevTools startup timed out')), 10000);

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve({ proc, wsUrl: match[1] });
      }
    });

    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early with code ${code}\n${stderr}`));
    });
  });
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method && this.handlers.has(msg.method)) {
        for (const fn of this.handlers.get(msg.method)) fn(msg.params);
      }
    });
  }

  on(method, fn) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(fn);
  }

  off(method, fn) {
    const list = this.handlers.get(method);
    if (!list) return;
    this.handlers.set(method, list.filter((item) => item !== fn));
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) {
      throw new Error('Evaluation error: ' + JSON.stringify(exceptionDetails));
    }
    return result.value;
  }

  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function verifyUrl(cdp, url, label, port) {
  const consoleErrors = [];
  const exceptions = [];
  const localFailures = [];
  const jsonFetches = [];
  const unminifiedAssets = [];

  const onConsole = (p) => {
    if (p.type === 'error') {
      consoleErrors.push(p.args.map((a) => a.value ?? a.description).join(' '));
    }
  };
  const onException = (p) => {
    exceptions.push(`${p.exceptionDetails.text} ${p.exceptionDetails.exception?.description || ''}`.trim());
  };
  const onResponse = (p) => {
    if (p.response.url.startsWith(`http://127.0.0.1:${port}`) && p.response.status >= 400) {
      localFailures.push(`${p.response.status} ${p.response.url}`);
    }
    if (/\/data\/.*\.json(\?|$)/.test(p.response.url)) {
      jsonFetches.push(p.response.url);
    }
    if (/(\/styles\/main\.css|\/js\/[^/]+\.js)(\?|$)/.test(p.response.url)) {
      unminifiedAssets.push(p.response.url);
    }
  };

  cdp.on('Runtime.consoleAPICalled', onConsole);
  cdp.on('Runtime.exceptionThrown', onException);
  cdp.on('Network.responseReceived', onResponse);

  try {
    await cdp.send('Page.navigate', { url });
    await sleep(1000);

    const init = await cdp.eval(`({
      nodes: document.querySelectorAll('[data-node-id]').length,
      paths: document.querySelectorAll('.lineage-path').length,
      hasKastri: Boolean(document.getElementById('era-kastri')),
      brandMarkLoaded: (() => {
        const img = document.querySelector('.brand-mark img');
        return Boolean(img && img.complete && img.naturalWidth > 0);
      })(),
      footerMarkLoaded: (() => {
        const img = document.querySelector('.footer-mark');
        return Boolean(img && img.complete && img.naturalWidth > 0);
      })(),
    })`);

    // Hero shrinking Cycladic head check (expanded at y=0, mid-scroll at y=92, compact at y=350)
    const measureHeader = async (scrollY) => {
      await cdp.eval(`window.scrollTo({ top: ${scrollY}, behavior: 'instant' })`);
      await sleep(450);
      return cdp.eval(`(() => {
        const header = document.getElementById('site-header');
        const brand = document.querySelector('.brand');
        const nav = document.querySelector('.header-nav');
        const img = document.querySelector('.brand-mark img');
        const b = brand.getBoundingClientRect();
        const n = nav.getBoundingClientRect();
        const overlaps = !(b.right <= n.left || b.left >= n.right || b.bottom <= n.top || b.top >= n.bottom);
        return {
          headerHeight: header ? Math.round(header.getBoundingClientRect().height) : 0,
          headWidth: img ? Math.round(img.getBoundingClientRect().width) : 0,
          overlaps,
          brandRect: { left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom) },
          navRect: { left: Math.round(n.left), right: Math.round(n.right), top: Math.round(n.top), bottom: Math.round(n.bottom) },
        };
      })()`);
    };

    const heroTop = await measureHeader(0);
    const heroMid = await measureHeader(92);
    const heroScrolled = await measureHeader(350);
    await cdp.eval(`window.scrollTo({ top: 0, behavior: 'instant' })`);
    await sleep(150);
    const noHeaderOverlap = !heroTop.overlaps && !heroMid.overlaps && !heroScrolled.overlaps;

    // Footer copyright & swatch removal check
    const footerCheck = await cdp.eval(`(() => {
      const footer = document.querySelector('.site-footer');
      const text = footer ? footer.textContent : '';
      return {
        hasCopyright: text.includes('Copyright bramp.net'),
        hasRemovedSwatches: text.includes('Cinnabar Ochre') || text.includes('Azurite Blue'),
      };
    })()`);

    // Force lazy tree photos to load and verify all 12 render cleanly
    await cdp.eval(`Promise.all([...document.querySelectorAll('.node-photo')].map(img => {
      img.loading = 'eager';
      return img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; });
    }))`);
    const treePhotosLoaded = await cdp.eval(`(() => {
      const imgs = [...document.querySelectorAll('.node-photo')];
      return { count: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length };
    })()`);

    // Verify .node-height stays on one line without overflow or overlapping .node-action
    const checkNodeHeights = async (viewportLabel) => cdp.eval(`(() => {
      const issues = [];
      for (const foot of document.querySelectorAll('.node-foot')) {
        const node = foot.closest('[data-node-id]');
        const id = node?.dataset.nodeId || 'unknown';
        const heightEl = foot.querySelector('.node-height');
        const actionEl = foot.querySelector('.node-action');
        if (!heightEl) continue;
        const footRect = foot.getBoundingClientRect();
        const heightRect = heightEl.getBoundingClientRect();
        const lineHeight = parseFloat(getComputedStyle(heightEl).lineHeight);
        const maxSingleLine = Number.isFinite(lineHeight) ? lineHeight * 1.35 : 24;
        if (heightRect.height > maxSingleLine) {
          issues.push({ viewport: '${viewportLabel}', id, reason: 'wrapped', height: heightRect.height, maxSingleLine });
        }
        if (heightRect.right > footRect.right + 1) {
          issues.push({ viewport: '${viewportLabel}', id, reason: 'overflow', heightRight: heightRect.right, footRight: footRect.right });
        }
        if (actionEl) {
          const heightOpacity = parseFloat(getComputedStyle(heightEl).opacity);
          const actionOpacity = parseFloat(getComputedStyle(actionEl).opacity);
          if (heightOpacity > 0.1 && actionOpacity > 0.1) {
            const actionRect = actionEl.getBoundingClientRect();
            if (heightRect.right > actionRect.left + 1) {
              issues.push({ viewport: '${viewportLabel}', id, reason: 'overlap', heightRight: heightRect.right, actionLeft: actionRect.left });
            }
          }
        }
      }
      return issues;
    })()`);

    const nodeHeightIssues = [];
    nodeHeightIssues.push(...(await checkNodeHeights('1280x900')));
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1050,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await sleep(150);
      nodeHeightIssues.push(...(await checkNodeHeights('1050x900')));
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      await sleep(150);
    }

    // Specimen Drawer: default museum photo, 2nd photo variant, 3D study + pigment toggle, archive link, 2D plate
    await cdp.eval(`document.querySelector('[data-node-id="spedos"]').click()`);
    await sleep(450);
    const drawerOpen = await cdp.eval(`document.getElementById('specimen-drawer').open`);
    const specimenFullPage = await cdp.eval(`(() => {
      const r = document.getElementById('specimen-drawer').getBoundingClientRect();
      return r.width >= window.innerWidth * 0.8 && r.height >= window.innerHeight * 0.8 && r.left > 8 && r.top > 8;
    })()`);
    const photo1 = await cdp.eval(`(() => {
      const stage = document.getElementById('drawer-viewer-stage');
      const img = stage.querySelector('.viewer-photo img');
      const cap = stage.querySelector('.viewer-photo-caption');
      const cred = stage.querySelector('.photo-credit-bar');
      const orderOk = Boolean(cap && cred && (cap.compareDocumentPosition(cred) & Node.DOCUMENT_POSITION_FOLLOWING));
      return {
        src: img?.getAttribute('src') || '',
        loaded: Boolean(img && img.complete && img.naturalWidth > 0),
        hasCredit: Boolean(cred),
        orderOk,
      };
    })()`);
    await cdp.eval(`document.getElementById('drawer-media-next').click()`);
    await sleep(350);
    const photo2 = await cdp.eval(`(() => {
      const img = document.querySelector('.viewer-photo img');
      return { src: img?.getAttribute('src') || '', loaded: Boolean(img && img.complete && img.naturalWidth > 0) };
    })()`);
    await cdp.eval(`document.getElementById('drawer-media-prev').click()`);
    await sleep(200);
    const backToPhoto1 = await cdp.eval(`document.querySelector('.viewer-photo img')?.getAttribute('src') === ${JSON.stringify(photo1.src)}`);
    const photoVariantSwitched = photo1.loaded && photo2.loaded && photo1.hasCredit && photo1.orderOk && backToPhoto1 && photo1.src !== photo2.src;
    const noPlaceholderTabs = await cdp.eval(
      `document.querySelectorAll('[data-media-type="procedural"], [data-media-type="iframe"]').length === 0`,
    );
    await cdp.eval(`document.querySelector('[data-media-type="glb"]').click()`);
    const glbLoaded = await cdp.eval(`(async () => {
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        const mv = document.querySelector('model-viewer');
        if (mv && mv.loaded) return true;
        await new Promise((r) => setTimeout(r, 150));
      }
      return false;
    })()`);
    const glbCreditOk = await cdp.eval(`(() => {
      const stage = document.getElementById('drawer-viewer-stage');
      const cap = stage.querySelector('.viewer-photo-caption');
      const cred = stage.querySelector('.photo-credit-bar');
      const orderOk = Boolean(cap && cred && (cap.compareDocumentPosition(cred) & Node.DOCUMENT_POSITION_FOLLOWING));
      const textOk = Boolean(cred && cred.textContent.includes('Minneapolis Institute of Art'));
      const noMetaCard = !document.getElementById('drawer-meta-card');
      const noOuterCaption = !document.getElementById('drawer-viewer-caption');
      return orderOk && textOk && noMetaCard && noOuterCaption;
    })()`);

    // Compare mode: pin Spedos, select Violin-Shaped, switch via dropdown, close via X
    await cdp.eval(`document.getElementById('btn-start-compare').click()`);
    await sleep(450);
    const dockOpen = await cdp.eval(`document.getElementById('compare-dock').classList.contains('is-open')`);
    nodeHeightIssues.push(...(await checkNodeHeights('1280x900 compare')));
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1050,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await sleep(600);
      nodeHeightIssues.push(...(await checkNodeHeights('1050x900 compare')));
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      await sleep(150);
    }
    const nodeHeightSingleLineOk = nodeHeightIssues.length === 0;
    await cdp.eval(`document.querySelector('[data-node-id="violin"]').click()`);
    await sleep(300);
    const compareOpen = await cdp.eval(`document.getElementById('compare-modal').open`);
    const compareRows = await cdp.eval(`document.querySelectorAll('#cmp-tbody tr').length`);
    const compareScrollOk = await cdp.eval(`(() => {
      const optA = document.querySelectorAll('#cmp-select-a option').length;
      const optB = document.querySelectorAll('#cmp-select-b option').length;
      const wrap = document.querySelector('.compare-table-wrap');
      return optA === 12 && optB === 12 && Boolean(wrap && wrap.scrollHeight <= wrap.clientHeight + 2);
    })()`);
    await cdp.eval(`(() => {
      const sel = document.getElementById('cmp-select-b');
      sel.value = 'kapsala';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(150);
    const compareSwitchOk = await cdp.eval(`document.getElementById('cmp-name-b').textContent === 'Kapsala'`);
    await cdp.eval(`document.getElementById('compare-close').click()`);
    await sleep(400);
    const compareCloseClearsDock = await cdp.eval(`!document.getElementById('compare-dock').classList.contains('is-open')`);

    // On-page Context Sections: verify drawer removed, sections visible, filters work
    const contextDrawerRemoved = await cdp.eval(`!document.getElementById('context-drawer')`);
    const islandCards = await cdp.eval(`document.querySelectorAll('#section-islands [data-island-card]').length`);
    const mapStats = await cdp.eval(`(() => ({
      shapes: document.querySelectorAll('#section-islands .islands-map-svg path.island-shape').length,
      pins: document.querySelectorAll('#section-islands .islands-map-svg [data-map-island]').length,
      context: document.querySelectorAll('#section-islands .islands-map-svg path.map-land-context').length,
    }))()`);
    await cdp.eval(`document.querySelector('#section-islands [data-map-island="naxos"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await sleep(100);
    const naxosActive = await cdp.eval(`document.querySelector('#section-islands [data-map-island="naxos"]').classList.contains('is-active') && document.getElementById('island-card-naxos').classList.contains('is-highlighted')`);
    const mapVectorCheck = mapStats.shapes === 6 && mapStats.pins === 7 && mapStats.context >= 12 && naxosActive;
    const meaningVisible = await cdp.eval(`Boolean(document.querySelector('#section-meaning .info-card'))`);
    const footerSourcesOk = await cdp.eval(
      `document.querySelector('.footer-citations a')?.getAttribute('href') === '#meaning-sources' && Boolean(document.getElementById('meaning-sources'))`,
    );
    const archiveResourcesVisible = await cdp.eval(
      `document.querySelectorAll('#additional-resources a').length >= 3`,
    );
    const ec3DeepDiveLink = await cdp.eval(
      `Boolean(document.querySelector('#era-ec3 .era-deep-link[href="#meaning-post-canonical"]'))`,
    );
    const postCanonicalFactors = await cdp.eval(
      `document.querySelectorAll('#meaning-post-canonical .spotlight-factor').length`,
    );
    await cdp.eval(`document.querySelector('#meaning-post-canonical [data-compare-a="spedos"][data-compare-b="phylakopi"]').click()`);
    await sleep(250);
    const postCanonicalCompare = await cdp.eval(`({
      open: document.getElementById('compare-modal').open,
      nameA: document.getElementById('cmp-name-a').textContent,
      nameB: document.getElementById('cmp-name-b').textContent,
    })`);
    const postCanonicalCompareOk =
      postCanonicalCompare.open &&
      postCanonicalCompare.nameA === 'Spedos' &&
      postCanonicalCompare.nameB === 'Phylakopi I';
    await cdp.eval(`document.getElementById('compare-clear').click()`);
    await sleep(350);
    const photoCreditListsRemoved = await cdp.eval(
      `!document.getElementById('photo-credits') && !document.getElementById('afterlives-photo-credits')`,
    );
    // Force lazy Afterlives photos to load and verify all 6 images + 3 rights-reserved plaques
    await cdp.eval(`Promise.all([...document.querySelectorAll('#section-afterlives .inspiration-photo')].map(img => {
      img.loading = 'eager';
      return img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; });
    }))`);
    const afterlifePhotosLoaded = await cdp.eval(`(() => {
      const imgs = [...document.querySelectorAll('#section-afterlives .inspiration-photo')];
      return { count: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length };
    })()`);
    const rightsPlaques = await cdp.eval(`document.querySelectorAll('#section-afterlives .inspiration-media--rights').length`);

    const allInsp = await cdp.eval(`document.querySelectorAll('#section-afterlives #inspirations-grid article:not([hidden])').length`);
    await cdp.eval(`document.querySelector('[data-filter-cat="modernist-affinity"]').click()`);
    const modernistInsp = await cdp.eval(`document.querySelectorAll('#section-afterlives #inspirations-grid article:not([hidden])').length`);
    await cdp.eval(`document.querySelector('[data-filter-cat="fashion-living-aegean"]').click()`);
    const fashionInsp = await cdp.eval(`document.querySelectorAll('#section-afterlives #inspirations-grid article:not([hidden])').length`);
    const noRuntimeJsonFetch = jsonFetches.length === 0;
    const cacheBustedAssetsOk = await cdp.eval(`(() => {
      const cssHref = document.querySelector('link[rel="stylesheet"][href^="./main-"]')?.getAttribute('href') || '';
      const jsSrc = document.querySelector('script[type="module"][src^="./app-"]')?.getAttribute('src') || '';
      return /^\\.\\/main-[0-9a-f]{8}\\.css$/.test(cssHref) && /^\\.\\/app-[0-9a-f]{8}\\.js$/.test(jsSrc);
    })()`);
    const noUnminifiedAssets = unminifiedAssets.length === 0;

    const heroShrinkOk =
      heroTop.headerHeight >= 180 &&
      heroTop.headWidth >= 100 &&
      heroScrolled.headerHeight <= 80 &&
      heroScrolled.headWidth <= 48 &&
      noHeaderOverlap;

    const passed =
      init.nodes === 12 &&
      init.paths >= 10 &&
      init.hasKastri &&
      init.brandMarkLoaded &&
      init.footerMarkLoaded &&
      heroShrinkOk &&
      footerCheck.hasCopyright &&
      !footerCheck.hasRemovedSwatches &&
      treePhotosLoaded.count === 12 &&
      treePhotosLoaded.loaded === 12 &&
      nodeHeightSingleLineOk &&
      drawerOpen &&
      specimenFullPage &&
      photoVariantSwitched &&
      noPlaceholderTabs &&
      glbLoaded &&
      glbCreditOk &&
      dockOpen &&
      compareOpen &&
      compareRows === 7 &&
      compareScrollOk &&
      compareSwitchOk &&
      compareCloseClearsDock &&
      contextDrawerRemoved &&
      islandCards === 7 &&
      mapVectorCheck &&
      meaningVisible &&
      footerSourcesOk &&
      archiveResourcesVisible &&
      ec3DeepDiveLink &&
      postCanonicalFactors === 4 &&
      postCanonicalCompareOk &&
      photoCreditListsRemoved &&
      afterlifePhotosLoaded.count === 6 &&
      afterlifePhotosLoaded.loaded === 6 &&
      rightsPlaques === 3 &&
      allInsp === 9 &&
      modernistInsp === 4 &&
      fashionInsp === 3 &&
      noRuntimeJsonFetch &&
      cacheBustedAssetsOk &&
      noUnminifiedAssets &&
      consoleErrors.length === 0 &&
      exceptions.length === 0 &&
      localFailures.length === 0;

    console.log(
      JSON.stringify(
        {
          label,
          passed,
          checks: {
            ...init,
            heroTop,
            heroMid,
            heroScrolled,
            noHeaderOverlap,
            heroShrinkOk,
            footerCheck,
            treePhotosLoaded,
            nodeHeightSingleLineOk,
            nodeHeightIssues,
            drawerOpen,
            specimenFullPage,
            photoVariantSwitched,
            noPlaceholderTabs,
            glbLoaded,
            glbCreditOk,
            dockOpen,
            compareOpen,
            compareRows,
            compareScrollOk,
            compareSwitchOk,
            compareCloseClearsDock,
            contextDrawerRemoved,
            islandCards,
            mapVectorCheck,
            meaningVisible,
            footerSourcesOk,
            archiveResourcesVisible,
            ec3DeepDiveLink,
            postCanonicalFactors,
            postCanonicalCompareOk,
            photoCreditListsRemoved,
            afterlifePhotosLoaded,
            rightsPlaques,
            allInsp,
            modernistInsp,
            fashionInsp,
            noRuntimeJsonFetch,
            cacheBustedAssetsOk,
            noUnminifiedAssets,
            unminifiedAssets,
            jsonFetches,
          },
          consoleErrors,
          exceptions,
          localFailures,
        },
        null,
        2,
      ),
    );

    return passed;
  } finally {
    cdp.off('Runtime.consoleAPICalled', onConsole);
    cdp.off('Runtime.exceptionThrown', onException);
    cdp.off('Network.responseReceived', onResponse);
  }
}

async function runBrowserTests() {
  if (typeof WebSocket === 'undefined') {
    console.error('Native WebSocket is required (use Node.js 22+ or run with --static-only).');
    return false;
  }

  const chromePath = findChrome();
  if (!chromePath) {
    console.error(
      'Could not find Chrome or Chromium. Set CHROME_PATH=/path/to/chrome or run:\n' +
        '  node scripts/test.mjs --static-only',
    );
    return false;
  }

  let server;
  let chrome;
  try {
    const srv = await startServer();
    server = srv.server;
    const ch = await launchChrome(chromePath);
    chrome = ch.proc;

    const listUrl = ch.wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*/, '/json/list');
    const targets = await (await fetch(listUrl)).json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];

    const cdp = new CDP(pageTarget.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');

    const okRoot = await verifyUrl(cdp, `http://127.0.0.1:${srv.port}/`, 'root (/)', srv.port);
    const okSubpath = await verifyUrl(
      cdp,
      `http://127.0.0.1:${srv.port}/cycladic-atlas/`,
      'subpath (/cycladic-atlas/)',
      srv.port,
    );

    cdp.close();
    return okRoot && okSubpath;
  } finally {
    if (chrome) chrome.kill('SIGTERM');
    if (server) server.close();
  }
}

const staticOk = await runStaticAudit();
if (!staticOk) {
  process.exit(1);
}

if (!STATIC_ONLY) {
  const browserOk = await runBrowserTests();
  if (!browserOk) {
    console.error('BROWSER VERIFICATION FAILED');
    process.exit(1);
  }
  console.log('ALL TESTS PASSED.');
}
