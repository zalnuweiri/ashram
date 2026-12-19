// What each page looks like when its link is shared (Messages, WhatsApp, Instagram,
// X…). Link previewers don't run JavaScript, so vite.config.js writes these into
// the HTML at build time. Images are built by source/build-share-images.sh.
import { PRODUCT, PRODUCTS } from './product.js';

// The address the site is served from. Previews need full URLs.
export const SITE_URL = 'https://alashram-apparel.com';

export const SHARE = {
  home: {
    path: '/',
    title: 'Al-Ashram',
    description: `${PRODUCT.drop}: the tee. All proceeds go directly to a family in Gaza.`,
    image: '/share/home.jpg',
  },
  drop03: {
    path: '/drop-03',
    title: `${PRODUCT.drop}: ${PRODUCT.name} · Al-Ashram`,
    description: `$${PRODUCT.price}, shipping included. Beefy Hanes tee, screen printed in NYC. All proceeds go directly to a family in Gaza.`,
    image: '/share/drop-03.jpg',
  },
  drop04: {
    path: '/drop-04/',
    title: `${PRODUCTS.hat.drop}: ${PRODUCTS.hat.name} · Al-Ashram`,
    description: `$${PRODUCTS.hat.price}, pre-order. Black cap embroidered in light pink. All proceeds go directly to a family in Gaza.`,
    image: '/share/drop-04.jpg',
  },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** <title>, description and Open Graph / Twitter tags for one page. */
export function shareTags({ path, title, description, image }) {
  const url = SITE_URL + path;
  const img = SITE_URL + image;
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Al-Ashram" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:image" content="${img}" />`,
  ].join('\n  ');
}
