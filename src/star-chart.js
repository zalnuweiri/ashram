// The tatreez eight-point star as a cross-stitch chart, plus its flat SVG.
// No Three.js here, so any page can draw the star without the 3D engine.

export const N = 29;
export const C = (N - 1) / 2;
const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// Thread palette of southern Palestinian tatreez, worked on dark ground cloth
// (Hebron/Gaza thobes on black or indigo cotton; Ramallah jellaya on indigo):
//   madder/cochineal red is the dominant thread; Jaffa wine-red; Gaza magenta;
//   indigo (nileh); green; saffron yellow as a sparing accent; undyed linen.
// Lifted slightly so each reads on the carbon field.
const T = {
  madder:  '#B8262B',
  wine:    '#7F1B2C',
  magenta: '#A3245F',
  indigo:  '#34488C',
  green:   '#2F6B42',
  saffron: '#D3A126',
  linen:   '#E8DCC2',
};
const CENTRE = hex(T.linen); // the first stitch: undyed linen
// rings by stitch distance from the centre: 0-1, 2-3, 4-5, 6-7, 8-9, 10-11, 12-13 (outline)
const RINGS = [T.madder, T.saffron, T.madder, T.green, T.wine, T.indigo, T.madder].map(hex);
const TIPS = hex(T.magenta);

/** The chart: one entry per stitch. Shared with the 2D fallback. */
export function starCells() {
  const cells = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = Math.abs(x - C), dy = Math.abs(y - C);
      const m = dx + dy;
      const cheb = Math.max(dx, dy);
      if (!(m <= 13 || (cheb <= 9 && m <= 17))) continue;
      const band = m <= 1 ? 0 : m <= 3 ? 1 : m <= 5 ? 2 : m <= 7 ? 3 : m <= 9 ? 4 : m <= 11 ? 5 : 6;
      const tip = m > 13;
      const color = m === 0 ? CENTRE : tip ? TIPS : RINGS[band];
      cells.push({ x, y, m, ring: tip ? 7 : band, color });
    }
  return cells;
}

export function starSvg() {
  const cell = 14, gap = 2.4;
  const rgb = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
  const rects = starCells().map((c) => `<rect x="${c.x * cell}" y="${c.y * cell}" width="${cell - gap}" height="${cell - gap}" fill="${rgb(c.color)}"/>`).join('');
  return `<svg viewBox="0 0 ${N * cell} ${N * cell}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">${rects}</svg>`;
}
