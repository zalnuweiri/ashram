# Builds the site's front/back product images from the 3D renders.
# Back: removes the oversized art from the render, then re-prints the art from the
# flat layout at the flat's scale (anchored on the neck opening).
import sys, numpy as np
from PIL import Image, ImageFilter
# usage (from al-ashram/): python3 source/build-product-images.py source public/products
SRC, OUT = sys.argv[1], sys.argv[2]
S = 0.9                       # flat px -> render px (neck opening 167px flat ≈ 150px render)
CROP = (440, 95, 1070, 830)   # same box for both sides so the flip lines up (630x735 = 6:7)

def L(img): return np.asarray(img.convert('L')).astype('float32')
def blur(a, r): return np.asarray(Image.fromarray(np.clip(a, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype('float32')
def blurF(a, r):
    # float gaussian via separable numpy convolution
    k = int(r * 3); x = np.arange(-k, k + 1); g = np.exp(-x**2 / (2 * r * r)); g /= g.sum()
    a = np.apply_along_axis(lambda m: np.convolve(m, g, 'same'), 0, a)
    return np.apply_along_axis(lambda m: np.convolve(m, g, 'same'), 1, a)
def maxf(a, k): return np.asarray(Image.fromarray(a.astype('float32'), 'F').filter(ImageFilter.MaxFilter(k)))
def minf(a, k): return np.asarray(Image.fromarray(a.astype('float32'), 'F').filter(ImageFilter.MinFilter(k)))

def shirt_mask(lum, close=9):
    m = (lum > 70).astype('float32')
    m = minf(maxf(m, close), close)                      # close small notches from dark linework at the edges
    # fill holes (dark print areas fully inside the shirt)
    from collections import deque
    h, w = m.shape; bg = np.zeros_like(m, bool); q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if m[y, x] < .5 and not bg[y, x]: bg[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if m[y, x] < .5 and not bg[y, x]: bg[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
            ny, nx = y+dy, x+dx
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and m[ny, nx] < .5:
                bg[ny, nx] = True; q.append((ny, nx))
    return (~bg).astype('float32')

def cutout(rgb, mask):
    alpha = np.clip(blur(mask * 255, 0.8), 0, 255).astype('uint8')
    im = Image.fromarray(rgb.astype('uint8')).convert('RGBA'); im.putalpha(Image.fromarray(alpha))
    return im.crop(CROP)

front = Image.open(f'{SRC}/render-front.webp').convert('RGB')
back = Image.open(f'{SRC}/render-back-oversized-art.webp').convert('RGB')
fl, bl = L(front), L(back)
fmask, bmask = shirt_mask(fl), shirt_mask(bl, close=9)

# ---------- front: as rendered ----------
cutout(np.asarray(front), fmask).save(f'{OUT}/shirt-front.webp', quality=90)

# ---------- back: strip the art ----------
b = np.asarray(back).astype('float32')
# shirt silhouette: back render threshold, plus the front's (same framing) on the lower torso
# where dark linework touches the edge
lower = np.zeros_like(bmask); lower[470:, 590:922] = 1
bmask = np.maximum(bmask, fmask * lower)
# fabric shading: multi-scale normalized blur over non-ink pixels
inside = bmask > 0
def nblur(w, r):
    den = blurF(w, r); return blurF(bl * w, r) / np.maximum(den, 1e-4), den
shade = np.full_like(bl, 245.0)
for _ in range(2):
    ink = inside & (bl < shade * 0.97)
    w = (inside & ~maxf(ink.astype('float32'), 13).astype(bool)).astype('float32')
    big, dbig = nblur(w, 36)
    small, dsmall = nblur(w, 9)
    big = np.where(dbig > 0.01, big, 245.0)
    k = np.clip((dsmall - 0.5) / 0.4, 0, 1)
    shade = small * k + big * (1 - k)
shade = np.where(inside, shade, bl)
ink = inside & (bl < shade * 0.95)
inkzone = blur(maxf(ink.astype('float32'), 15), 4)          # soft region to repaint
inkzone = np.clip(inkzone * 1.6, 0, 1)
# knit rib texture borrowed from the front render (same model, same framing)
rib = fl - blur(fl, 3)
rib[fl < 120] = 0                                            # ignore the chest patch / collar interior
# the front's chest patch would leak its mesh pattern: swap in plain knit from just below it
# (the rib runs vertically, so a vertical shift lines up)
py0, py1, px0, px1 = 232, 385, 758, 875
rib[py0:py1, px0:px1] = rib[py0 + 170:py1 + 170, px0:px1]
rib = np.clip(rib, -10, 10)
clean_l = np.clip(shade + rib * 0.8, 0, 255)
tint = np.array([1.0, 1.0, 1.0])                             # renders are neutral white
clean = clean_l[..., None] * tint
b = b * (1 - inkzone[..., None]) + clean * inkzone[..., None]
# match the back's overall fabric tone to the front render so the flip feels like one shirt
torso = np.zeros_like(bl, bool); torso[480:740, 620:890] = True
fmean = fl[torso & (fl > 150)].mean(); bmean = L(Image.fromarray(np.clip(b,0,255).astype('uint8')))[torso].mean()
gain = 0.95; print('tone gain', round(gain, 3))
b = b * gain

# ---------- back: re-print art at flat-layout size ----------
flat = Image.open(f'{SRC}/flat-layout.png').convert('L')
ax0, ay0, ax1, ay1 = 803, 530, 1024, 861                    # art bbox in the flat
art = flat.crop((ax0 - 2, ay0 - 2, ax1 + 2, ay1 + 2))
aw, ah = round(art.width * S), round(art.height * S)
art = np.asarray(art.resize((aw, ah), Image.LANCZOS)).astype('float32') / 255
# placement: flat neck-top y=430, panel centre x=911  ->  render neck-top y=120, centre x=753
cx = 753 + ((ax0 + ax1) / 2 - 911) * S
top = 120 + (ay0 - 2 - 430) * S
x0, y0 = round(cx - aw / 2), round(top)
region = b[y0:y0 + ah, x0:x0 + aw]
region *= (0.06 + 0.94 * art)[..., None]                     # ink multiplies onto the lit fabric
b[y0:y0 + ah, x0:x0 + aw] = region
print('art placed at', x0, y0, aw, ah)

cutout(np.clip(b, 0, 255), bmask).save(f'{OUT}/shirt-back.webp', quality=90)
