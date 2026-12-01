# Builds the site's front/back product images from the flat product photos
# (source/new-front.png, source/new-back.webp): cuts the white tee off its
# white/grey backdrop, then frames both sides identically (same shirt width,
# same position) in a 630×735 (6:7) transparent canvas so the flip lines up.
#
# usage (from al-ashram-v3/):  python3 source/build-product-photos.py
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

W, H = 630, 735
SHIRT_W = 600          # shirt width inside the canvas, px
TOP = 30               # gap above the collar

def backdrop_mask(rgb, tol):
    """Flood the backdrop in from the image edges; stop where colour departs from the local backdrop."""
    a = rgb.astype('int16')
    h, w, _ = a.shape
    bg = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1): q.append((y, x)); bg[y, x] = True
    for y in range(h):
        for x in (0, w - 1): q.append((y, x)); bg[y, x] = True
    while q:
        y, x = q.popleft()
        c = a[y, x]
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx]:
                # compare with the neighbour we came from: follows soft backdrop gradients,
                # stops at the shirt's shaded edge
                if np.abs(a[ny, nx] - c).max() <= tol:
                    bg[ny, nx] = True; q.append((ny, nx))
    return bg

def white_backdrop(rgb, floor):
    """Backdrop = near-white pixels (every channel ≥ floor) connected to the image edge."""
    white = rgb.min(axis=2) >= floor
    h, w = white.shape
    bg = np.zeros((h, w), bool)
    q = deque((y, x) for y in range(h) for x in (0, w - 1) if white[y, x])
    q.extend((y, x) for x in range(w) for y in (0, h - 1) if white[y, x])
    for y, x in q: bg[y, x] = True
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and white[ny, nx]:
                bg[ny, nx] = True; q.append((ny, nx))
    return bg

def cut(path, tol=None, trim=0, floor=None):
    im = Image.open(path).convert('RGB')
    if trim: im = im.crop((trim, trim, im.width - trim, im.height - trim))  # drop a grey frame
    rgb = np.asarray(im)
    bg = white_backdrop(rgb, floor) if floor else backdrop_mask(rgb, tol)
    m = Image.fromarray(((~bg) * 255).astype('uint8'))
    # tidy: drop specks, close pinholes, soften the edge by a pixel
    m = m.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    m = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.9))
    out = im.convert('RGBA'); out.putalpha(m)
    return out.crop(m.point(lambda v: 255 if v > 40 else 0).getbbox())

def frame(shirt):
    s = SHIRT_W / shirt.width
    shirt = shirt.resize((round(shirt.width * s), round(shirt.height * s)), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    canvas.paste(shirt, ((W - shirt.width) // 2, TOP), shirt)
    return canvas

front = frame(cut('source/new-front.png', tol=2))
back = frame(cut('source/new-back.webp', trim=8, floor=250))  # grey frame, white backdrop, off-white tee
front.save('public/products/shirt-front.webp', quality=90, method=6)
back.save('public/products/shirt-back.webp', quality=90, method=6)

# Square JPG thumbnail for the bag and Stripe Checkout: the tee on a darker ivory tile
S = 800
tile = Image.new('RGB', (S, S), (0xD9, 0xCC, 0xB0))
t = front.crop(front.getchannel('A').getbbox())
k = min((S - 140) / t.width, (S - 140) / t.height)
t = t.resize((round(t.width * k), round(t.height * k)), Image.LANCZOS)
tile.paste(t, ((S - t.width) // 2, (S - t.height) // 2), t)
tile.save('public/products/shirt-thumb.jpg', quality=86, optimize=True, progressive=True)
print('front', front.getchannel('A').getbbox(), 'back', back.getchannel('A').getbbox())
