"""Al-Ashram star QR codes: a working QR code worked into the eight-point tatreez star.

The star is the site's medallion (src/star-chart.js), scaled up: a square with
clipped corners overlapped by a larger diamond. Two styles are built each run:

  panel  the QR code whole on an ivory panel in the star's square; the tatreez
         stitches only fill the band and points around it.
  woven  the medallion's coloured rings run straight through the code. Every
         module is a stitch: where the code needs dark it takes a deep shade of
         that ring's thread, where it needs light a pale tint of the same thread
         (every pair has 7:1 contrast or more). A scanner only sees light/dark,
         so it reads a clean QR code; the eye sees one embroidered star.

Both use error correction H (30%) and keep a light quiet zone of 3 modules.

Run:  python source/build-star-qr.py [url]      (needs: pip install segno pillow)
Out:  exports/qr/al-ashram-star-qr[-woven].svg / .png / -on-carbon.png / -on-white.png
"""
import os
import sys

import segno
from PIL import Image, ImageDraw

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://alashram-apparel.com'
OUT = 'exports/qr'

# Thread palette, same as src/star-chart.js
T = {
    'madder': '#B8262B', 'wine': '#7F1B2C', 'magenta': '#A3245F', 'indigo': '#34488C',
    'green': '#2F6B42', 'saffron': '#D3A126', 'linen': '#E8DCC2',
}
# Deep shade / pale tint of each thread, for the woven code's dark and light modules
SHADE = {
    'madder': ('#7E161B', '#F2CBC3'), 'saffron': ('#5E420C', '#F5E2A6'), 'green': ('#1C4A2B', '#CDE4CE'),
    'wine': ('#561020', '#EDC9CF'), 'indigo': ('#22306A', '#CDD5EF'), 'magenta': ('#6C1640', '#F1C7D9'),
    'linen': ('#171714', '#F6EFDE'),
}
IVORY, CARBON, OXBLOOD = '#EFE6D2', '#171714', '#9D211F'

qr = segno.make(URL, error='h', boost_error=False)
matrix = [list(row) for row in qr.matrix]
Q = len(matrix)                      # modules per side (33 for this URL)
H = (Q - 1) // 2
QUIET = 3                            # light margin around the code, in modules
LIGHT = H + QUIET                    # light zone: |x|,|y| <= LIGHT
SQUARE = LIGHT + 3                   # the star's square: 3 rows of stitches past the light zone
DIAMOND = round(SQUARE * 13 / 9)     # the medallion's proportions: square 9, diamond 13
CORNER = 2 * SQUARE - 1              # clip one stitch off each square corner, as on the site
R = DIAMOND                          # grid radius
N = 2 * R + 1
GAP = 0.16                           # stitches show a little ground between them, like the site's star
FINDERS = {(r, c) for r0, c0 in ((0, 0), (0, Q - 7), (Q - 7, 0)) for r in range(r0, r0 + 7) for c in range(c0, c0 + 7)}


def in_star(dx, dy):
    m, cheb = dx + dy, max(dx, dy)
    return m <= DIAMOND or (cheb <= SQUARE and m <= CORNER)


def dark_at(gx, gy):
    qx, qy = gx - R + H, gy - R + H
    return 0 <= qx < Q and 0 <= qy < Q and bool(matrix[qy][qx]), (qy, qx)


def panel_cells():
    """Style 'panel': (gx, gy, colour, inset?) per stitch; the ivory panel is one rect."""
    rings = ['madder', 'saffron', 'green', 'wine', 'indigo', 'madder']
    for gy in range(N):
        for gx in range(N):
            dx, dy = abs(gx - R), abs(gy - R)
            if not in_star(dx, dy):
                continue
            m, cheb = dx + dy, max(dx, dy)
            if cheb <= LIGHT:
                dark, pos = dark_at(gx, gy)
                if dark:
                    yield gx, gy, OXBLOOD if pos in FINDERS else CARBON, False
                continue
            if m > DIAMOND:
                yield gx, gy, T['magenta'], True
            else:
                band = (m - (LIGHT + 1)) * len(rings) // (DIAMOND - LIGHT)
                yield gx, gy, T[rings[min(max(band, 0), len(rings) - 1)]], True


def woven_cells():
    """Style 'woven': the medallion's rings across the whole star, code included."""
    rings = ['madder', 'saffron', 'madder', 'green', 'wine', 'indigo', 'madder']  # centre outward, as on the site
    for gy in range(N):
        for gx in range(N):
            dx, dy = abs(gx - R), abs(gy - R)
            if not in_star(dx, dy):
                continue
            m, cheb = dx + dy, max(dx, dy)
            thread = 'linen' if m == 0 else 'magenta' if m > DIAMOND else rings[min(6, m * 7 // (DIAMOND + 1))]
            if cheb <= H:            # the code: deep shade for dark modules, pale tint for light.
                dark, _ = dark_at(gx, gy)  # Solid, no stitch gaps: gaps break up the finder squares.
                yield gx, gy, SHADE[thread][0 if dark else 1], False
            elif cheb <= LIGHT:      # quiet zone: pale tints, so the pattern carries on but stays light
                yield gx, gy, SHADE[thread][1], True
            else:                    # the star's band and points in full-strength thread
                yield gx, gy, T[thread], True


STYLES = {
    'panel': (panel_cells, IVORY),          # (cells, colour under the light zone)
    'woven': (woven_cells, SHADE['linen'][1]),
}


def svg(style):
    cells, ground = STYLES[style]
    unit = 10
    size = N * unit
    p0 = (R - LIGHT) * unit
    g = GAP * unit / 2
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="crispEdges">',
           f'<title>Al-Ashram star QR code: {URL}</title>',
           f'<rect x="{p0}" y="{p0}" width="{(2 * LIGHT + 1) * unit}" height="{(2 * LIGHT + 1) * unit}" fill="{ground}"/>']
    for gx, gy, colour, inset in cells():
        i = g if inset else 0
        out.append(f'<rect x="{gx * unit + i:g}" y="{gy * unit + i:g}" width="{unit - 2 * i:g}" height="{unit - 2 * i:g}" fill="{colour}"/>')
    out.append('</svg>')
    return '\n'.join(out)


def png(style, cell, background=None, margin=0):
    cells, ground = STYLES[style]
    size = N * cell + 2 * margin
    img = Image.new('RGBA', (size, size), background or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    p0 = margin + (R - LIGHT) * cell
    d.rectangle([p0, p0, p0 + (2 * LIGHT + 1) * cell - 1, p0 + (2 * LIGHT + 1) * cell - 1], fill=ground)
    g = round(GAP * cell / 2)
    for gx, gy, colour, inset in cells():
        x, y = margin + gx * cell, margin + gy * cell
        i = g if inset else 0
        d.rectangle([x + i, y + i, x + cell - 1 - i, y + cell - 1 - i], fill=colour)
    return img


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    cell = 40
    for style in STYLES:
        name = f'{OUT}/al-ashram-star-qr' + ('' if style == 'panel' else f'-{style}')
        with open(f'{name}.svg', 'w') as f:
            f.write(svg(style))
        png(style, cell).save(f'{name}.png')
        png(style, cell, CARBON, margin=4 * cell).convert('RGB').save(f'{name}-on-carbon.png')
        png(style, cell, '#FFFFFF', margin=4 * cell).convert('RGB').save(f'{name}-on-white.png')
    print(f'{URL}\nQR version {qr.version}, {Q}x{Q} modules, error level {qr.error.upper()}; star grid {N}x{N}')
