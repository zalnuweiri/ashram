#!/bin/sh
# Link-preview images (what shows when the site is shared in Messages, WhatsApp,
# Instagram DMs, X…). 1200×630 is the size every platform expects.
#   /          → public/share/home.jpg    the tatreez star + wordmark (source/share-home.png)
#   /drop-03   → public/share/drop-03.jpg the tee, front
#   /drop-04/  → public/share/drop-04.jpg the globe-star logo
# Run from the project folder:  sh source/build-share-images.sh   (needs ImageMagick)
set -e
OUT=public/share
mkdir -p "$OUT"
CARBON='#171714'
IVORY='#EFE6D2'

magick source/share-home.png -resize x590 \
  -background "$CARBON" -gravity center -extent 1200x630 \
  -strip -quality 88 "$OUT/home.jpg"

magick public/products/shirt-front.webp -resize x580 \
  -background "$IVORY" -gravity center -extent 1200x630 -flatten \
  -strip -quality 88 "$OUT/drop-03.jpg"

magick public/brand/globe-star.webp -resize x430 \
  -background "$IVORY" -gravity center -extent 1200x630 -flatten \
  -strip -quality 88 "$OUT/drop-04.jpg"

magick identify -format "%f %wx%h %b\n" "$OUT"/*.jpg
