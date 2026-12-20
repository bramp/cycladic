import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const IMG_DIR = path.join(ROOT, 'assets', 'img');
const DOCS_DIR = path.join(ROOT, 'docs');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

function findChrome() {
  return CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate)) || null;
}

function ensureMagick() {
  try {
    execFileSync('magick', ['-version'], { stdio: 'ignore' });
  } catch {
    throw new Error('ImageMagick ("magick") is required on PATH to build icons.');
  }
}

function runMagick(args) {
  execFileSync('magick', args, { stdio: 'inherit' });
}

function launchChrome(chromePath) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      chromePath,
      [
        '--headless=new',
        '--disable-gpu',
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
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function captureSvg(cdp, svgPath, size, outPath) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: size,
    height: size,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send('Emulation.setDefaultBackgroundColorOverride', {
    color: { r: 0, g: 0, b: 0, a: 0 },
  });
  await cdp.send('Page.navigate', { url: `file://${svgPath}` });
  await sleep(250);
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: 0, y: 0, width: size, height: size, scale: 1 },
  });
  fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
}

async function main() {
  if (typeof WebSocket === 'undefined') {
    throw new Error('Native WebSocket is required (use Node.js 22+).');
  }
  const chromePath = findChrome();
  if (!chromePath) {
    throw new Error('Could not find Chrome or Chromium. Set CHROME_PATH=/path/to/chrome.');
  }
  ensureMagick();

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cycladic-icons-'));
  let chrome;

  try {
    const ch = await launchChrome(chromePath);
    chrome = ch.proc;

    const listUrl = ch.wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*/, '/json/list');
    const targets = await (await fetch(listUrl)).json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];

    const cdp = new CDP(pageTarget.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');

    const headSvg = path.join(IMG_DIR, 'cycladic-head.svg');
    const fav16Svg = path.join(IMG_DIR, 'favicon-16.svg');
    const fav32Svg = path.join(IMG_DIR, 'favicon-32.svg');

    const fav16Png = path.join(IMG_DIR, 'favicon-16x16.png');
    const fav32Png = path.join(IMG_DIR, 'favicon-32x32.png');
    const head512Png = path.join(tmpDir, 'head-512.png');
    const head64Png = path.join(tmpDir, 'head-64.png');

    await captureSvg(cdp, fav16Svg, 16, fav16Png);
    await captureSvg(cdp, fav32Svg, 32, fav32Png);
    await captureSvg(cdp, headSvg, 512, head512Png);
    await captureSvg(cdp, headSvg, 64, head64Png);

    cdp.close();

    // Optimize transparent PNG favicons to 8-bit PNG32
    runMagick([fav16Png, '-depth', '8', `PNG32:${fav16Png}`]);
    runMagick([fav32Png, '-depth', '8', `PNG32:${fav32Png}`]);

    // Pack multi-resolution legacy favicon.ico
    const icoPath = path.join(ROOT, 'favicon.ico');
    runMagick([fav16Png, fav32Png, icoPath]);

    // Generate opaque #F7F5F0 8-bit sRGB app icons
    const appIcons = [
      { file: 'apple-touch-icon.png', canvas: 180, inner: 152 },
      { file: 'icon-192.png', canvas: 192, inner: 162 },
      { file: 'icon-512.png', canvas: 512, inner: 432 },
    ];
    for (const { file, canvas, inner } of appIcons) {
      const out = path.join(IMG_DIR, file);
      runMagick([
        '-size', `${canvas}x${canvas}`, 'xc:#F7F5F0',
        '(', head512Png, '-resize', `${inner}x${inner}`, ')',
        '-gravity', 'center', '-composite',
        '-background', '#F7F5F0', '-alpha', 'remove', '-alpha', 'off',
        '-depth', '8', out,
      ]);
    }

    // Build 4-column x 3-strip preview sheet in docs/
    const previewPath = path.join(DOCS_DIR, 'icon-preview-chrome.png');
    const strips = [
      { bg: '#FFFFFF', y: 0 },
      { bg: '#F7F5F0', y: 340 },
      { bg: '#1C232B', y: 680 },
    ];
    const previewArgs = ['-size', '880x1020', 'xc:#FFFFFF'];
    for (const { bg, y } of strips) {
      if (y > 0) {
        previewArgs.push('(', '-size', '880x340', `xc:${bg}`, ')', '-geometry', `+0+${y}`, '-composite');
      }
      previewArgs.push(
        '(', head512Png, '-resize', '280x280', ')', '-geometry', `+30+${y + 30}`, '-composite',
        '(', head64Png, '-filter', 'point', '-resize', '128x128', ')', '-geometry', `+360+${y + 106}`, '-composite',
        '(', fav32Png, '-filter', 'point', '-resize', '128x128', ')', '-geometry', `+538+${y + 106}`, '-composite',
        '(', fav16Png, '-filter', 'point', '-resize', '128x128', ')', '-geometry', `+716+${y + 106}`, '-composite',
      );
    }
    previewArgs.push('-depth', '8', previewPath);
    runMagick(previewArgs);

    const outputs = [
      icoPath,
      fav16Png,
      fav32Png,
      ...appIcons.map(({ file }) => path.join(IMG_DIR, file)),
      previewPath,
    ];
    console.log('Rebuilt icon assets:');
    for (const file of outputs) {
      const { size } = fs.statSync(file);
      console.log(`  - ${path.relative(ROOT, file)} (${size} bytes)`);
    }
  } finally {
    if (chrome) chrome.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
