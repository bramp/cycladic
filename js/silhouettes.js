/* Cycladic Figurines Atlas — Modular silhouette & procedural 3D loft helper */

export function getSilhouetteInner(id, { pigment = false } = {}) {
  const fill = '#EAE4D8';
  const stroke = '#1C232B';
  const cinnabar = '#B85A43';
  const azurite = '#2C5E7A';

  const shapes = {
    'neolithic-precursors': `
      <path d="M44 40 C44 28 56 28 56 40 C58 50 66 56 68 72 C70 92 78 106 74 128 C70 148 61 158 50 158 C39 158 30 148 26 128 C22 106 30 92 32 72 C34 56 42 50 44 40 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M36 96 Q50 104 64 96" stroke="${stroke}" stroke-width="1" opacity="0.4"/>
      <path d="M32 126 Q50 134 68 126" stroke="${stroke}" stroke-width="0.9" opacity="0.35"/>
      ${pigment ? `<circle cx="46" cy="39" r="1.4" fill="${cinnabar}" opacity="0.7"/><circle cx="54" cy="39" r="1.4" fill="${cinnabar}" opacity="0.7"/>` : ''}
    `,
    violin: `
      <path d="M46 28 C46 20 54 20 54 28 L54 58 C68 61 74 69 74 78 C74 87 62 93 60 100 C60 107 76 117 76 135 C76 154 64 166 50 166 C36 166 24 154 24 135 C24 117 40 107 40 100 C38 93 26 87 26 78 C26 69 32 61 46 58 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M40 67 Q50 74 60 67" stroke="${stroke}" stroke-width="0.9" opacity="0.45"/>
      ${pigment ? `<line x1="44" y1="60" x2="56" y2="60" stroke="${cinnabar}" stroke-width="2.2"/><path d="M35 126 Q50 134 65 126" stroke="${cinnabar}" stroke-width="1.8" stroke-dasharray="3 2"/>` : ''}
    `,
    plastiras: `
      <path d="M50 12 C42 12 39 20 40 28 C41 34 44 38 45 43 L45 48 C34 50 28 57 28 68 L28 88 C28 95 33 98 38 98 L40 98 L36 162 C36 166 43 166 45 162 L48 118 L52 118 L55 162 C57 166 64 166 64 162 L60 98 L62 98 C67 98 72 95 72 88 L72 68 C72 57 66 50 55 48 L55 43 C56 38 59 34 60 28 C61 20 58 12 50 12 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M32 76 L48 76 M68 76 L52 76" stroke="${stroke}" stroke-width="1.1" opacity="0.7"/>
      <line x1="50" y1="22" x2="50" y2="29" stroke="${stroke}" stroke-width="1.1"/>
      ${pigment ? `<circle cx="45" cy="24" r="1.9" fill="${azurite}"/><circle cx="55" cy="24" r="1.9" fill="${azurite}"/><line x1="42" y1="16" x2="58" y2="16" stroke="${cinnabar}" stroke-width="2.2"/>` : ''}
    `,
    louros: `
      <path d="M50 10 C42 10 38 18 40 27 C41 34 44 39 45 46 L25 56 C22 58 22 66 28 68 L36 68 L38 104 L34 160 C34 165 42 165 44 160 L48 114 L52 114 L56 160 C58 165 66 165 66 160 L62 104 L64 68 L72 68 C78 66 78 58 75 56 L55 46 C56 39 59 34 60 27 C62 18 58 10 50 10 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M40 104 L50 112 L60 104" stroke="${stroke}" stroke-width="0.9" opacity="0.45"/>
      ${pigment ? `<circle cx="45" cy="24" r="1.9" fill="${azurite}"/><circle cx="55" cy="24" r="1.9" fill="${azurite}"/><path d="M41 15 Q50 11 59 15" stroke="${cinnabar}" stroke-width="2.2"/>` : ''}
    `,
    kapsala: `
      <path d="M50 10 C42 10 38 19 40 28 C41 35 44 40 44 47 C35 49 30 55 30 66 L32 88 C32 94 37 100 37 109 L36 161 C36 166 43 166 45 161 L48 112 L52 112 L55 161 C57 166 64 166 64 161 L63 109 C63 100 68 94 68 88 L70 66 C70 55 65 49 56 47 C56 40 59 35 60 28 C62 19 58 10 50 10 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M32 72 L66 72 M32 79 L66 79" stroke="${stroke}" stroke-width="1.1" opacity="0.7"/>
      <line x1="50" y1="20" x2="50" y2="28" stroke="${stroke}" stroke-width="1.1"/>
      ${pigment ? `<path d="M41 16 Q50 11 59 16" stroke="${azurite}" stroke-width="3"/><line x1="43" y1="24" x2="47" y2="24" stroke="${cinnabar}" stroke-width="2"/><line x1="53" y1="24" x2="57" y2="24" stroke="${cinnabar}" stroke-width="2"/>` : ''}
    `,
    spedos: `
      <path d="M50 8 C40 8 36 18 38 29 C39 36 43 41 43 48 C30 50 24 58 26 70 L28 89 C28 96 34 101 35 111 L34 163 C34 169 42 169 44 163 L48 114 L52 114 L56 163 C58 169 66 169 66 163 L65 111 C66 101 72 96 72 89 L74 70 C76 58 70 50 57 48 C57 41 61 36 62 29 C64 18 60 8 50 8 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M28 73 L68 73 M28 80 L68 80" stroke="${stroke}" stroke-width="1.2" opacity="0.75"/>
      <line x1="50" y1="19" x2="50" y2="29" stroke="${stroke}" stroke-width="1.2"/>
      <path d="M37 104 L50 112 L63 104" stroke="${stroke}" stroke-width="0.9" opacity="0.5"/>
      ${pigment ? `<path d="M39 14 Q50 8 61 14 L59 20 Q50 16 41 20 Z" fill="${azurite}" opacity="0.9"/><ellipse cx="45" cy="26" rx="2.4" ry="1.4" fill="${cinnabar}"/><ellipse cx="55" cy="26" rx="2.4" ry="1.4" fill="${cinnabar}"/>` : ''}
    `,
    dokathismata: `
      <path d="M38 12 L62 12 L56 38 L55 46 L76 54 L70 86 L62 102 L60 163 C59 167 53 167 52 163 L50 110 L48 163 C47 167 41 167 40 163 L38 102 L30 86 L24 54 L45 46 L44 38 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M29 68 L69 68 M31 76 L67 76" stroke="${stroke}" stroke-width="1.1" opacity="0.75"/>
      <line x1="50" y1="18" x2="50" y2="30" stroke="${stroke}" stroke-width="1.1"/>
      ${pigment ? `<path d="M38 14 L62 14 L58 20 L42 20 Z" fill="${azurite}" opacity="0.9"/><line x1="43" y1="26" x2="47" y2="26" stroke="${cinnabar}" stroke-width="2"/><line x1="53" y1="26" x2="57" y2="26" stroke="${cinnabar}" stroke-width="2"/>` : ''}
    `,
    chalandriani: `
      <path d="M36 16 L64 16 L58 40 L57 47 L74 53 L72 90 L64 108 L64 152 L55 152 L52 118 L48 118 L45 152 L36 152 L36 108 L28 90 L26 53 L43 47 L42 40 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M28 70 L70 70 M28 78 L70 78" stroke="${stroke}" stroke-width="1.2" opacity="0.75"/>
      <line x1="50" y1="22" x2="50" y2="33" stroke="${stroke}" stroke-width="1.2"/>
      ${pigment ? `<line x1="39" y1="18" x2="61" y2="18" stroke="${cinnabar}" stroke-width="2.4"/><circle cx="45" cy="26" r="1.7" fill="${azurite}"/><circle cx="55" cy="26" r="1.7" fill="${azurite}"/>` : ''}
    `,
    harpist: `
      <path d="M22 104 L54 104 L54 162 L48 162 L48 112 L28 112 L28 162 L22 162 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M22 72 L28 72 L28 104 L22 104 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
      <path d="M37 14 C32 14 30 22 33 30 C35 35 38 39 38 46 L34 62 L34 104 L58 104 L68 158 L75 158 L66 96 L48 92 L48 64 L66 70 L66 62 L46 52 L44 40 C48 34 47 14 37 14 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M62 60 L78 52 L78 92 L62 96 Z" fill="#FAF8F4" stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round"/>
      <line x1="67" y1="58" x2="67" y2="94" stroke="${stroke}" stroke-width="0.7" opacity="0.5"/>
      <line x1="72" y1="55" x2="72" y2="93" stroke="${stroke}" stroke-width="0.7" opacity="0.5"/>
      ${pigment ? `<path d="M32 16 Q40 12 46 18" stroke="${azurite}" stroke-width="3"/><line x1="65" y1="62" x2="77" y2="85" stroke="${cinnabar}" stroke-width="2.2"/>` : ''}
    `,
    flutist: `
      <path d="M50 12 C43 12 40 20 42 29 C43 35 45 40 45 46 L30 52 C26 54 24 62 29 66 L41 64 L40 100 L35 162 C35 167 42 167 44 162 L48 112 L52 112 L56 162 C58 167 65 167 65 162 L60 100 L59 64 L71 66 C76 62 74 54 70 52 L55 46 C55 40 57 35 58 29 C60 20 57 12 50 12 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M47 28 L30 62 M53 28 L70 62" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M30 62 L28 65 M70 62 L72 65" stroke="${stroke}" stroke-width="1.2"/>
      ${pigment ? `<line x1="42" y1="16" x2="58" y2="16" stroke="${azurite}" stroke-width="2.4"/><path d="M47 30 L31 60 M53 30 L69 60" stroke="${cinnabar}" stroke-width="1.8"/>` : ''}
    `,
    phylakopi: `
      <path d="M44 26 C44 18 56 18 56 26 L56 48 L74 56 L72 68 L60 66 L60 158 L40 158 L40 66 L28 68 L26 56 L44 48 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="50" y1="100" x2="50" y2="158" stroke="${stroke}" stroke-width="1" opacity="0.5"/>
      ${pigment ? `<line x1="42" y1="36" x2="58" y2="36" stroke="${cinnabar}" stroke-width="2"/><circle cx="46" cy="28" r="1.5" fill="${azurite}"/><circle cx="54" cy="28" r="1.5" fill="${azurite}"/>` : ''}
    `,
    'ayia-irini': `
      <path d="M45 30 C45 22 55 22 55 30 L55 52 L67 60 L64 70 L58 69 L57 154 C57 159 43 159 43 154 L42 69 L36 70 L33 60 L45 52 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M41 96 Q50 100 59 96" stroke="${stroke}" stroke-width="0.9" opacity="0.4"/>
      ${pigment ? `<line x1="43" y1="38" x2="57" y2="38" stroke="${cinnabar}" stroke-width="1.8" stroke-dasharray="2 2"/>` : ''}
    `,
  };

  return shapes[id] || shapes.spedos;
}

export function getSilhouetteSVG(id, { className = '', style = '', pigment = false } = {}) {
  const cls = className ? ` class="${className}"` : '';
  const st = style ? ` style="${style}"` : '';
  return `<svg viewBox="0 0 100 180"${cls}${st} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${getSilhouetteInner(id, { pigment })}</svg>`;
}

export function getLoftSlices(id) {
  switch (id) {
    case 'neolithic-precursors':
      return [
        [-102, 14, 11], [-80, 13, 11], [-62, 22, 14], [-34, 28, 17],
        [-2, 34, 21], [32, 31, 19], [66, 20, 13], [92, 12, 9]
      ];
    case 'violin':
      return [
        [-108, 7, 4], [-78, 7, 4], [-60, 17, 5], [-44, 27, 6],
        [-24, 15, 6], [-8, 13, 6], [14, 30, 6], [42, 31, 6], [70, 21, 5], [90, 9, 4]
      ];
    case 'phylakopi':
      return [
        [-106, 12, 6], [-82, 11, 6], [-62, 10, 6], [-48, 30, 6],
        [-26, 22, 7], [8, 21, 7], [46, 19, 6], [82, 17, 5], [96, 11, 4]
      ];
    case 'ayia-irini':
      return [
        [-104, 10, 5], [-80, 10, 5], [-60, 11, 6], [-46, 24, 6],
        [-22, 18, 6], [14, 19, 6], [52, 16, 5], [88, 10, 4]
      ];
    case 'dokathismata':
      return [
        [-112, 20, 6], [-82, 14, 6], [-64, 10, 7], [-50, 40, 7],
        [-18, 31, 8], [10, 22, 7], [42, 18, 6], [78, 13, 5], [98, 9, 4]
      ];
    case 'chalandriani':
      return [
        [-102, 20, 7], [-78, 15, 7], [-60, 11, 7], [-48, 37, 8],
        [-18, 30, 8], [12, 23, 7], [44, 20, 6], [76, 16, 6], [92, 12, 5]
      ];
    case 'harpist':
      return [
        [-106, 15, 11], [-80, 16, 12], [-62, 11, 10], [-44, 24, 14],
        [-10, 28, 20], [18, 30, 24], [48, 26, 20], [76, 22, 18], [94, 18, 14]
      ];
    case 'flutist':
      return [
        [-110, 15, 11], [-84, 15, 11], [-66, 11, 10], [-48, 34, 12],
        [-24, 24, 12], [6, 20, 11], [34, 22, 11], [66, 18, 9], [96, 13, 6]
      ];
    case 'louros':
      return [
        [-110, 15, 10], [-84, 14, 10], [-64, 10, 9], [-46, 36, 10],
        [-20, 24, 11], [10, 23, 11], [38, 22, 10], [68, 17, 8], [96, 12, 6]
      ];
    case 'plastiras':
      return [
        [-110, 17, 13], [-84, 15, 12], [-64, 10, 9], [-46, 29, 12],
        [-20, 25, 14], [10, 26, 14], [38, 23, 12], [68, 18, 9], [96, 12, 6]
      ];
    default:
      // kapsala, spedos
      return [
        [-112, 16, 10], [-86, 18, 12], [-66, 10, 9], [-50, 32, 11],
        [-22, 28, 13], [6, 22, 12], [28, 24, 12], [60, 19, 9], [96, 13, 6]
      ];
  }
}
