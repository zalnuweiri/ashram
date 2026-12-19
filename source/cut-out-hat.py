"""Cut the hat out of its grey studio background.

  source/hat-studio.webp  ->  public/products/hat.webp        (1200x1200, transparent)
                              public/products/hat-thumb.jpg   (800x800 on ivory, for the bag + Stripe)

The backdrop is a flat warm grey (~rgb 215,211,206) and the cap is near-black, so
GrabCut seeded from brightness separates them; the light-pink embroidery sits inside
the silhouette and is kept by filling holes. The cast shadow under the brim is dropped
(the page draws its own soft shadow, as it does for the tee).

Run from the project folder:  python3 source/cut-out-hat.py   (needs numpy, pillow, opencv-python-headless)
"""
import cv2
import numpy as np
from PIL import Image

SRC, OUT, THUMB = 'source/hat-studio.webp', 'public/products/hat.webp', 'public/products/hat-thumb.jpg'
IVORY = (239, 230, 210)

rgb = np.asarray(Image.open(SRC).convert('RGB'))
h, w = rgb.shape[:2]
lum = rgb.mean(axis=2)

def fill_holes(m):
    """Everything not reachable from the border through background is foreground."""
    flood = m.copy()
    pad = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(flood, pad, (0, 0), 255)
    return m | cv2.bitwise_not(flood)

# seeds: dark cloth is surely hat; bright grey touching the border is surely backdrop
dark = fill_holes((lum < 95).astype(np.uint8) * 255)
dark = cv2.erode(dark, np.ones((9, 9), np.uint8))
bright = (lum > 168).astype(np.uint8) * 255

mask = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
mask[lum < 140] = cv2.GC_PR_FGD
mask[bright > 0] = cv2.GC_PR_BGD
mask[:, :6] = mask[:, -6:] = mask[:6] = mask[-6:] = cv2.GC_BGD
mask[dark > 0] = cv2.GC_FGD
bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), mask, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
fg = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)

# keep the one big piece, fill the embroidery back in, smooth the outline
n, labels, stats, _ = cv2.connectedComponentsWithStats(fg)
fg = np.where(labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
# grey shadow wedges where the crown meets the brim: neutral and lighter than the cloth.
# (The pink embroidery is coloured, and any interior hole this makes is filled back.)
# Twill cloth is textured; shadow is smooth, which tells them apart where they're equally dark.
chroma = rgb.max(axis=2).astype(int) - rgb.min(axis=2)
L32 = lum.astype(np.float32)
texture = np.sqrt(np.maximum(cv2.blur(L32 * L32, (7, 7)) - cv2.blur(L32, (7, 7)) ** 2, 0))
fg[(lum > 95) & (chroma < 16)] = 0
fg[(lum > 55) & (chroma < 18) & (texture < 3.5)] = 0
n, labels, stats, _ = cv2.connectedComponentsWithStats(fg)
fg = np.where(labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
fg = fill_holes(fg)
# The brim's cast shadow starts nearly as dark as the cloth, so brightness alone can't
# find the edge. Down each column the brim's rolled edge is the darkest row; below it
# the shadow only gets lighter. Cut just under that darkest row (smoothed across columns).
top = int(h * 0.82)
smooth = cv2.GaussianBlur(lum.astype(np.float32), (0, 0), 2)[top:]
cut = top + np.argmin(smooth, axis=0) + 5
# at the brim's corners the edge curls up out of this band: leave those columns alone
cut[(cut < top + 20) | (smooth.min(axis=0) > 50)] = h
raw = cv2.medianBlur(cut.astype(np.float32)[None], 5)[0]
cut = np.maximum(raw, cv2.GaussianBlur(raw[None], (0, 0), 6)[0]).astype(int)  # smooth, but never into the cloth
rows = np.arange(h)[:, None]
fg[(rows > cut[None]) & (rows >= top)] = 0
# shave the little shadow nubs left at the corners
opened = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
fg[top:] = opened[top:]
fg = fill_holes(fg)
fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
alpha = cv2.GaussianBlur(fg, (0, 0), 1.1)

# un-mix the grey backdrop from the soft edge so it doesn't leave a pale halo
a = alpha[..., None] / 255.0
bg = np.array([215, 211, 206], float)
edge = (a > 0.02) & (a < 0.98)
out = rgb.astype(float)
unmixed = (out - bg * (1 - a)) / np.maximum(a, 0.02)
out = np.where(edge, np.clip(unmixed, 0, 255), out)
rgba = np.dstack([out.astype(np.uint8), alpha])

# trim to the cap and re-centre on a square canvas with a little air
ys, xs = np.nonzero(alpha > 8)
cap = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
side = int(max(cap.shape[:2]) * 1.08)
canvas = np.zeros((side, side, 4), np.uint8)
oy, ox = (side - cap.shape[0]) // 2, (side - cap.shape[1]) // 2
canvas[oy:oy + cap.shape[0], ox:ox + cap.shape[1]] = cap
img = Image.fromarray(canvas, 'RGBA')

img.resize((1200, 1200), Image.LANCZOS).save(OUT, 'WEBP', quality=88, method=6)
thumb = Image.new('RGB', img.size, IVORY)
thumb.paste(img, mask=img.split()[3])
thumb.resize((800, 800), Image.LANCZOS).save(THUMB, quality=86)
print('wrote', OUT, THUMB)
