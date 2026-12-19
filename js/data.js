/* Relative-path data loader for GitHub Pages compatibility */

export async function loadAtlasData() {
  const [atlasRes, islandsRes, inspirationsRes] = await Promise.all([
    fetch('./data/figurines.json'),
    fetch('./data/islands.json'),
    fetch('./data/inspirations.json'),
  ]);

  for (const [label, res] of [
    ['data/figurines.json', atlasRes],
    ['data/islands.json', islandsRes],
    ['data/inspirations.json', inspirationsRes],
  ]) {
    if (!res.ok) {
      throw new Error(`Failed to load ${label} (HTTP ${res.status})`);
    }
  }

  const [atlas, islands, inspirations] = await Promise.all([
    atlasRes.json(),
    islandsRes.json(),
    inspirationsRes.json(),
  ]);

  const figurineById = new Map(atlas.figurines.map((f) => [f.id, f]));
  const islandById = new Map(islands.islands.map((i) => [i.id, i]));

  return {
    atlas,
    islands,
    inspirations,
    figurineById,
    islandById,
  };
}

export function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
