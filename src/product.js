// The one product currently on sale. Edit this to change what the showcase shows.
// Photos: public/products/shirt-front.webp and shirt-back.webp (6:7 portrait, transparent background),
// plus shirt-thumb.jpg. All three are rebuilt from the photos in source/ by
// `python3 source/build-product-photos.py`.
export const PRODUCT = {
  drop: 'Drop 03',
  name: 'Al-Ashram Oversized Tee',
  price: 45,
  currency: 'USD',
  // Line breaks are kept on the page.
  blurb:
    'Beefy Hanes T-shirt. Archival art by Burhan Karkoutly.\nAll proceeds go directly to a family in Gaza.',
  // Shown under the description, and on the Stripe checkout line
  preorder: {
    note: 'Pre-order, expected to ship starting December 27',
    checkoutNote: 'Pre-order, ships from Dec 27',
    event: {
      before: 'Available in person at ',
      label: 'December 19 NYC fundraiser',
      url: 'https://realevents.co/e/direct-aid-fundraiser-for-gaza',
    },
  },
  // How many shirts you have in each size. Checkout never sells past these:
  // the server counts paid orders (and checkouts in progress) in Stripe and
  // marks a size sold out by itself. Change a number here only when you get
  // more stock, then redeploy.
  sizes: [
    { label: 'S', stock: 10y },
    { label: 'M', stock: 15 },
    { label: 'L', stock: 20 },
    { label: 'XL', stock: 17 },
    { label: '2XL', stock: 13 },
  ],
  specs: ['Screen printed locally in NYC', 'Oversized fit, dropped shoulders', 'Small chest print, large back print', 'Black ink on white'],
};

// When to email you (see netlify/functions/stripe-webhook.mjs). An alert goes
// out the moment a sale crosses one of these "left" counts.
export const STOCK_ALERTS = {
  totalLeft: [20, 10, 5, 0], // shirts left across all sizes (75 in stock)
  sizeLeft: [3, 0],          // shirts left in any one size
};
