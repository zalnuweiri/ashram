// Everything on sale. Edit this to change what the shop shows and sells; the
// server reprices every checkout from here, so the browser can't change a price.
//
// Stock: each size is a "sku" with its own count. Checkout never sells past
// these: the server counts paid orders (and checkouts in progress) in Stripe and
// marks a sku sold out by itself. Change a number only when you get more stock,
// then redeploy. Never rename a sku once it has sold: orders are counted by it.
// stock: null means no limit (pre-orders): it never sells out and sends no stock alerts.
//
// Photos: tee  → public/products/shirt-*.webp + shirt-thumb.jpg (source/build-product-photos.py)
//         hat  → public/products/hat.webp + hat-thumb.jpg     (source/cut-out-hat.py)
export const CURRENCY = 'USD';
/** What an unlimited sku reports as "left": far past any real order. */
export const NO_LIMIT = 9999;
/** Most of one sku a single order can hold: 10 for stocked items, no cap for pre-orders. */
export const maxPerOrder = (sku) => (skuInfo(sku)?.stock == null ? NO_LIMIT : 10);

export const PRODUCTS = {
  tee: {
    id: 'tee',
    drop: 'Drop 03',
    name: '“Until Victory” Tee',
    short: 'Tee',
    price: 45,
    page: '/drop-03',
    thumb: '/products/shirt-thumb.jpg',
    cutout: '/products/shirt-front.webp', // transparent, for the shop's product switch
    // Line breaks are kept on the page.
    blurb: 'Beefy Hanes T-shirt. Archival art by Burhan Karkoutly.',
    // Shown under the description, and on the Stripe checkout line
    preorder: {
      note: 'Pre-order, expected to ship starting December 27',
      checkoutNote: 'Pre-order, ships from Dec 27',
      shipsFrom: 'December 27',
      event: {
        before: 'Available in person at ',
        label: 'December 19 NYC fundraiser',
        url: 'https://realevents.co/e/direct-aid-fundraiser-for-gaza',
      },
    },
    // sku = the size label, as the tee's first orders were recorded
    sizes: [
      { label: 'S', sku: 'S', stock: 10 },
      { label: 'M', sku: 'M', stock: 15 },
      { label: 'L', sku: 'L', stock: 20 },
      { label: 'XL', sku: 'XL', stock: 17 },
      { label: '2XL', sku: '2XL', stock: 13 },
    ],
    specs: ['Screen printed locally in NYC', 'Oversized fit, dropped shoulders', 'Small chest print, large back print', 'Black ink on white'],
    shipping: 0, // included in the price
    // Email alerts (server/webhook.js) the moment a sale crosses one of these "left" counts
    alerts: { totalLeft: [20, 10, 5, 0], sizeLeft: [3, 0] },
  },
  hat: {
    id: 'hat',
    drop: 'Drop 04',
    name: 'I want 4 u what u want 4 Palestine Hat',
    short: 'Hat',
    price: 30,
    page: '/drop-04/',
    thumb: '/products/hat-thumb.jpg',
    cutout: '/products/hat.webp',
    blurb: 'Black cap, embroidered in light pink.',
    preorder: {
      note: 'Pre-order, expected to ship starting January 2',
      checkoutNote: 'Pre-order, ships from Jan 2',
      shipsFrom: 'January 2',
      event: {
        before: 'Available in person at ',
        label: 'December 19 NYC fundraiser',
        url: 'https://realevents.co/e/direct-aid-fundraiser-for-gaza',
      },
    },
    // Shipping is NOT included for hats: an order with any hats pays this once,
    // whatever else is in it. Tee-only orders ship free.
    shipping: 10,
    sizes: [{ label: 'One size', sku: 'HAT', stock: null }], // pre-order: no limit
    specs: ['Embroidered front', 'One size'],
    alerts: { totalLeft: [], sizeLeft: [] },
  },
};

// The tee, for code that only deals with it
export const PRODUCT = { ...PRODUCTS.tee, currency: CURRENCY };

/** Every sku on sale: { sku, size, stock, product } */
export const SKUS = Object.values(PRODUCTS).flatMap((p) => p.sizes.map((s) => ({ sku: s.sku, size: s.label, stock: s.stock, product: p })));
export const skuInfo = (sku) => SKUS.find((s) => s.sku === sku);

/** Shipping for a set of { sku } lines: the highest fee of any product in it, charged once. */
export const shippingFor = (lines) => Math.max(0, ...lines.map((l) => skuInfo(l.sku)?.product.shipping || 0));
