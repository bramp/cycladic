/* Hydration for pre-rendered Geography & Islands, Context & Meaning, and Afterlives sections */

export function initContextSections({
  islandsMount,
  meaningMount,
  afterlivesMount,
  onSelectFigurine,
  onCompareFigurines,
}) {
  function bindFigurineChips(container) {
    if (!container) return;
    container.querySelectorAll('[data-jump-figurine]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelectFigurine(btn.dataset.jumpFigurine);
      });
    });
  }

  function focusIsland(islandId) {
    if (!islandsMount) return;
    islandsMount.querySelectorAll('[data-map-island]').forEach((pin) => {
      pin.classList.toggle('is-active', pin.dataset.mapIsland === islandId);
    });
    let targetCard = null;
    islandsMount.querySelectorAll('[data-island-card]').forEach((card) => {
      const match = card.dataset.islandCard === islandId;
      card.classList.toggle('is-highlighted', match);
      if (match) targetCard = card;
    });
    if (targetCard) {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  if (islandsMount) {
    islandsMount.querySelectorAll('[data-map-island]').forEach((pin) => {
      const activate = () => focusIsland(pin.dataset.mapIsland);
      pin.addEventListener('click', activate);
      pin.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });

    islandsMount.querySelectorAll('[data-island-card]').forEach((card) => {
      const setMapActive = (active) => {
        const id = card.dataset.islandCard;
        islandsMount.querySelectorAll('[data-map-island]').forEach((pin) => {
          pin.classList.toggle('is-active', active && pin.dataset.mapIsland === id);
        });
      };
      card.addEventListener('mouseenter', () => setMapActive(true));
      card.addEventListener('mouseleave', () => setMapActive(false));
      card.addEventListener('focusin', () => setMapActive(true));
      card.addEventListener('focusout', () => setMapActive(false));
    });

    bindFigurineChips(islandsMount);
  }

  if (meaningMount) {
    bindFigurineChips(meaningMount);
    meaningMount.querySelectorAll('[data-compare-a][data-compare-b]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onCompareFigurines?.(btn.dataset.compareA, btn.dataset.compareB);
      });
    });
  }

  if (afterlivesMount) {
    bindFigurineChips(afterlivesMount);
    const filterButtons = afterlivesMount.querySelectorAll('[data-filter-cat]');
    const cards = afterlivesMount.querySelectorAll('#inspirations-grid article[data-inspiration-cat]');
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const activeFilter = btn.dataset.filterCat;
        filterButtons.forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.filterCat === activeFilter));
        });
        cards.forEach((card) => {
          card.hidden = activeFilter !== 'all' && card.dataset.inspirationCat !== activeFilter;
        });
      });
    });
  }

  return { focusIsland };
}
