/* Embedded static data loader (zero runtime JSON fetches) */

export function loadAtlasData() {
  const dataEl = document.getElementById('atlas-data');
  if (!dataEl) {
    throw new Error('Missing embedded #atlas-data payload in index.html');
  }
  const data = JSON.parse(dataEl.textContent);
  const figurines = data.figurines || [];
  const islands = data.islands || [];

  return {
    figurines,
    archiveHubs: data.archiveHubs || [],
    figurineById: new Map(figurines.map((f) => [f.id, f])),
    islandById: new Map(islands.map((i) => [i.id, i])),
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
