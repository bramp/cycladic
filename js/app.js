/* Main ES module entrypoint for Cycladic Figurines Atlas */

import { escapeHTML, loadAtlasData } from './data.js';
import { initCompare } from './compare.js';
import { initContextSections } from './context.js';
import { initSpecimenDrawer } from './drawer.js';
import { initTree } from './tree.js';

function initShrinkingHeaderFallback() {
  const header = document.getElementById('site-header');
  if (!header) return;

  const supportsScrollDriven =
    window.CSS?.supports?.('(animation-timeline: scroll()) and (animation-range: 0% 100%)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (supportsScrollDriven || reducedMotion.matches) return;

  const updateShrink = () => {
    const dist = window.innerWidth < 768 ? 132 : 184;
    const progress = Math.min(1, Math.max(0, window.scrollY / dist));
    header.style.setProperty('--shrink', progress.toFixed(4));
  };

  window.addEventListener('scroll', updateShrink, { passive: true });
  window.addEventListener('resize', updateShrink, { passive: true });
  updateShrink();
}

async function bootstrap() {
  initShrinkingHeaderFallback();

  const canvas = document.getElementById('atlas-canvas');
  let pigmentEnabled = false;

  try {
    const { atlas, islands, inspirations, figurineById, islandById } = await loadAtlasData();

    // Sync hero text cleanly from JSON source of truth
    const spanEl = document.getElementById('hero-span');
    const descEl = document.getElementById('hero-description');
    if (spanEl && atlas.meta?.span) {
      spanEl.textContent = atlas.meta.span;
    }
    if (descEl && atlas.meta?.heroDescription) {
      descEl.textContent = atlas.meta.heroDescription;
    }

    let drawer;
    let compare;
    let tree;

    const contextSections = initContextSections({
      islandsMount: document.getElementById('islands-mount'),
      meaningMount: document.getElementById('meaning-mount'),
      afterlivesMount: document.getElementById('afterlives-mount'),
      atlas,
      islands,
      inspirations,
      figurineById,
      onSelectFigurine: (id) => drawer.open(id),
      onCompareFigurines: (idA, idB) => compare.openModal(idA, idB),
    });

    const getPigment = () => pigmentEnabled;
    const setPigment = (value) => {
      pigmentEnabled = Boolean(value);
      drawer?.syncPigment(pigmentEnabled);
      compare?.syncPigment(pigmentEnabled);
    };

    compare = initCompare({
      dockEl: document.getElementById('compare-dock'),
      modalDialog: document.getElementById('compare-modal'),
      figurineById,
      getPigment,
      setPigment,
      onStateChange: (pinnedId) => tree?.setCompareHighlight(pinnedId),
    });

    drawer = initSpecimenDrawer({
      dialog: document.getElementById('specimen-drawer'),
      figurineById,
      islandById,
      archiveHubs: atlas.archiveHubs || [],
      getPigment,
      setPigment,
      onStartCompare: (specimen) => compare.pin(specimen),
      onOpenIsland: (islandId) => contextSections.focusIsland(islandId),
    });

    tree = initTree({
      canvas,
      atlas,
      figurineById,
      onNodeClick: (id) => {
        const pinned = compare.getPinnedId();
        if (pinned && pinned !== id) {
          compare.openModal(pinned, id);
        } else {
          drawer.open(id);
        }
      },
    });
  } catch (err) {
    console.error('Failed to initialize Cycladic Figurines Atlas:', err);
    canvas.innerHTML = `
      <div class="load-error" role="alert">
        <h2>Could not load atlas data</h2>
        <p>The site loads dynamically from <code>./data/figurines.json</code>, <code>./data/islands.json</code>, and <code>./data/inspirations.json</code>. Please serve this folder over HTTP (for example <code>python3 -m http.server</code> or GitHub Pages) rather than opening <code>index.html</code> via <code>file://</code>.</p>
        <p style="font-size:0.8rem;color:#5A636E;">Details: ${escapeHTML(err.message)}</p>
      </div>
    `;
  }
}

bootstrap();
