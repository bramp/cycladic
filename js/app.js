/* Main ES module entrypoint for Cycladic Figurines Atlas */

import { escapeHTML, loadAtlasData } from './data.js';
import { initCompare } from './compare.js';
import { initContextDrawer } from './context.js';
import { initSpecimenDrawer } from './drawer.js';
import { initTree } from './tree.js';

async function bootstrap() {
  const canvas = document.getElementById('atlas-canvas');
  let pigmentEnabled = false;

  try {
    const { atlas, islands, inspirations, figurineById, islandById } = await loadAtlasData();

    // Sync hero text cleanly from JSON source of truth
    const spanEl = document.getElementById('hero-span');
    const descEl = document.getElementById('hero-description');
    if (spanEl && atlas.meta?.span) {
      spanEl.innerHTML = `<span class="eyebrow-rule"></span>${escapeHTML(atlas.meta.span)}`;
    }
    if (descEl && atlas.meta?.heroDescription) {
      descEl.textContent = atlas.meta.heroDescription;
    }

    let drawer;
    let compare;
    let tree;

    const contextDrawer = initContextDrawer({
      dialog: document.getElementById('context-drawer'),
      atlas,
      islands,
      inspirations,
      figurineById,
      onSelectFigurine: (id) => drawer.open(id),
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
      onOpenIsland: (islandId) => contextDrawer.open('islands', { islandId }),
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

    // Wire header & footer context drawer triggers
    document.querySelectorAll('[data-open-context]').forEach((btn) => {
      btn.addEventListener('click', () => {
        contextDrawer.open(btn.dataset.openContext);
      });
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
