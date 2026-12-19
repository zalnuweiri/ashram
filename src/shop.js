// The bag, live stock and Stripe Checkout, shared by every page that sells
// something (the tee on index.html, the hat on drop-04/). Each page draws its own
// product and calls shop.add(sku); everything after that happens here.
//
// Bag lines are { sku, qty }, kept in this browser only so a refresh or a
// cancelled checkout doesn't lose them. Prices are never trusted from here: the
// server reprices everything from src/product.js.
import { CURRENCY, NO_LIMIT, SKUS, maxPerOrder, shippingFor, skuInfo } from './product.js';

const BAG_KEY = 'al-ashram:bag';
const CS_KEY = 'al-ashram:cs';

export const money = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

/** "Size M" for sized products, "One size" otherwise. */
export const sizeText = ({ size, product }) => (product.sizes.length > 1 ? `Size ${size}` : size);

/** The pre-order box under a product's description. */
export function renderPreorder(box, product) {
  if (!box) return;
  box.replaceChildren(); // the shop re-renders this when switching products
  if (!product.preorder) return;
  const { note, event } = product.preorder;
  const p1 = document.createElement('p');
  p1.textContent = note;
  box.append(p1);
  if (event) {
    const p2 = document.createElement('p');
    const a = document.createElement('a');
    a.href = event.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = event.label;
    p2.append(event.before, a);
    box.append(p2);
  }
}

const SHEET_HTML = (intlHref) => `
  <dialog class="sheet" aria-labelledby="sheet-title" data-sheet>
    <div class="sheet-head">
      <h2 id="sheet-title">Your bag</h2>
      <button class="sheet-close" type="button" aria-label="Close bag" data-sheet-close>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      </button>
    </div>
    <ul class="lines" data-lines></ul>
    <div class="sheet-empty" data-empty>
      <p>Your bag is empty.</p>
      <a href="#shop" data-sheet-close>Back to the shop</a>
    </div>
    <div class="sheet-foot" data-foot>
      <p class="subtotal"><span>Subtotal</span><span data-subtotal></span></p>
      <p class="ship-row"><span>Shipping</span><span data-shipping></span></p>
      <p class="subtotal total"><span>Total</span><span data-total></span></p>
      <p class="sheet-note" data-ship-note></p>
      <p class="sheet-note">Ships to US addresses. Outside the US? <a href="${intlHref}" data-sheet-close>Ask us</a>. Payment is handled securely by Stripe.</p>
      <p class="sheet-error" role="alert" data-checkout-error></p>
      <button class="add checkout" type="button" data-checkout>
        <span data-checkout-label>Checkout</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
  </dialog>
  <div class="toast" role="status" aria-live="polite" data-toast></div>`;

/**
 * @param {object}   o
 * @param {string|Function} o.from  the page path Stripe returns shoppers to ('/', '/drop-03', '/drop-04/'), or a function giving it
 * @param {object}  [o.lenis]    smooth-scroll instance to pause while the bag is open
 * @param {Function}[o.onStock]  called after live stock changes (repaint sold-out states)
 * @param {Function}[o.scrollTo] scroll to an in-page target (#shop, #intl) after closing the bag
 */
export function createShop({ from, lenis = null, onStock = () => {}, scrollTo = null }) {
  const $ = (s, r = document) => r.querySelector(s);
  const intlHref = $('[data-intl]') ? '#intl' : '/drop-03#intl';
  document.body.insertAdjacentHTML('beforeend', SHEET_HTML(intlHref));

  // live stock per sku: starts from product.js, then /api/stock fills in Stripe's numbers
  const left = Object.fromEntries(SKUS.map((s) => [s.sku, s.stock ?? NO_LIMIT]));
  const maxQty = (sku) => Math.min(maxPerOrder(sku), Math.max(0, left[sku] ?? 0));

  const store = {
    read() { try { return JSON.parse(localStorage.getItem(BAG_KEY)) || []; } catch { return []; } },
    write(v) { try { localStorage.setItem(BAG_KEY, JSON.stringify(v)); } catch {} },
  };
  let bag = store
    .read()
    .map((l) => ({ sku: l.sku ?? l.size, qty: l.qty })) // bags saved before hats were { size, qty }
    .filter((l) => skuInfo(l.sku) && Number.isInteger(l.qty) && l.qty > 0);

  const sheet = $('[data-sheet]');
  const linesEl = $('[data-lines]', sheet);
  const bagBtn = $('[data-bag]');
  const checkoutBtn = $('[data-checkout]', sheet);
  const checkoutErr = $('[data-checkout-error]', sheet);
  const toast = $('[data-toast]');
  const count = () => bag.reduce((n, l) => n + l.qty, 0);
  const lineLabel = (sku) => {
    const info = skuInfo(sku);
    return info.product.sizes.length > 1 ? `the ${info.product.short.toLowerCase()} in size ${info.size}` : `the ${info.product.short.toLowerCase()}`;
  };

  let toastT;
  function say(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toast.classList.remove('show'), Math.max(3400, msg.length * 70));
  }

  function render() {
    const n = count();
    $('[data-bag-count]').textContent = n;
    bagBtn.setAttribute('aria-label', `Bag, ${n} item${n === 1 ? '' : 's'}`);
    $('[data-empty]', sheet).hidden = n > 0;
    $('[data-foot]', sheet).hidden = n === 0;
    const subtotal = bag.reduce((t, l) => t + l.qty * skuInfo(l.sku).product.price, 0);
    const ship = shippingFor(bag);
    $('[data-subtotal]', sheet).textContent = money(subtotal);
    $('[data-shipping]', sheet).textContent = ship ? money(ship) : 'Included';
    $('[data-total]', sheet).textContent = money(subtotal + ship);
    const shipNote = $('[data-ship-note]', sheet);
    shipNote.hidden = !ship;
    shipNote.textContent = ship ? `Tees ship free. Orders with a hat pay a flat ${money(ship)} for shipping.` : '';
    linesEl.innerHTML = bag
      .map((l, i) => {
        const info = skuInfo(l.sku);
        return `
      <li class="line">
        <img src="${info.product.thumb}" alt="" width="800" height="800" />
        <div class="line-info">
          <p class="line-name">${info.product.name}</p>
          <p class="line-size">${sizeText(info)}</p>
          <div class="qty" role="group" aria-label="Quantity, ${lineLabel(l.sku)}">
            <button type="button" data-qty="${i}" data-d="-1" aria-label="One fewer">−</button>
            <span aria-live="polite">${l.qty}</span>
            <button type="button" data-qty="${i}" data-d="1" aria-label="One more"${l.qty >= maxQty(l.sku) ? ' disabled' : ''}>+</button>
          </div>
        </div>
        <div class="line-end">
          <p class="line-price">${money(l.qty * info.product.price)}</p>
          <button type="button" class="line-remove" data-remove="${i}">Remove</button>
        </div>
      </li>`;
      })
      .join('');
    store.write(bag);
  }

  linesEl.addEventListener('click', (e) => {
    const q = e.target.closest('[data-qty]');
    const r = e.target.closest('[data-remove]');
    if (q) {
      const l = bag[+q.dataset.qty];
      l.qty = Math.max(0, Math.min(maxQty(l.sku), l.qty + Number(q.dataset.d)));
      if (!l.qty) bag.splice(+q.dataset.qty, 1);
    } else if (r) bag.splice(+r.dataset.remove, 1);
    else return;
    checkoutErr.textContent = '';
    render();
  });

  /** Take in live stock: tell the page, and trim the bag to what's actually left. */
  function applyStock(next) {
    for (const k of Object.keys(left)) if (Number.isInteger(next?.[k])) left[k] = next[k];
    onStock();
    const changes = [];
    bag = bag.filter((l) => {
      const cap = maxQty(l.sku);
      if (cap <= 0) { changes.push(`${lineLabel(l.sku)} sold out`); return false; }
      if (l.qty > cap) { changes.push(`only ${cap} left of ${lineLabel(l.sku)}`); l.qty = cap; }
      return true;
    });
    render();
    return changes;
  }
  let stockReq = null;
  function refreshStock() {
    stockReq ??= fetch('/api/stock', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const changes = d?.left ? applyStock(d.left) : [];
        if (changes.length) say(`Your bag was updated: ${changes.join(', ')}.`);
      })
      .catch(() => {})
      .finally(() => { stockReq = null; });
    return stockReq;
  }

  function open() {
    checkoutErr.textContent = '';
    refreshStock();
    lenis?.stop();
    sheet.showModal();
  }
  sheet.addEventListener('close', () => { if (!document.body.classList.contains('is-loading')) lenis?.start(); });
  sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); }); // backdrop
  sheet.querySelectorAll('[data-sheet-close]').forEach((el) =>
    el.addEventListener('click', (e) => {
      sheet.close();
      const href = el.getAttribute('href');
      if (href?.startsWith('#') && $(href)) {
        e.preventDefault();
        if (href === '#intl') $('[data-intl]').open = true;
        scrollTo ? scrollTo(href) : $(href).scrollIntoView({ behavior: 'smooth' });
      }
    })
  );
  bagBtn.addEventListener('click', open);

  /** Put one of `sku` in the bag. Returns false (and says why) if there's none left to add. */
  function add(sku) {
    const line = bag.find((l) => l.sku === sku);
    if ((line?.qty || 0) >= maxQty(sku)) {
      say(left[sku] > 0 ? `That's all we have of ${lineLabel(sku)}.` : `Sorry, ${lineLabel(sku)} is sold out.`);
      return false;
    }
    if (line) line.qty += 1;
    else bag.push({ sku, qty: 1 });
    render();
    const info = skuInfo(sku);
    say(`${info.product.sizes.length > 1 ? `${info.product.short}, size ${info.size},` : `The ${info.product.short.toLowerCase()}`} is in your bag.`);
    return true;
  }

  checkoutBtn.addEventListener('click', async () => {
    if (!bag.length || checkoutBtn.disabled) return;
    checkoutBtn.disabled = true;
    checkoutErr.textContent = '';
    $('[data-checkout-label]', sheet).textContent = 'Opening secure checkout…';
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ items: bag, from: typeof from === 'function' ? from() : from }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.left) applyStock(data.left); // sold out while they were shopping
      if (!res.ok || !data.url) throw new Error(data.error || 'Checkout could not open. Please try again.');
      try { sessionStorage.setItem(CS_KEY, data.id); } catch {}
      location.assign(data.url);
    } catch (e) {
      checkoutErr.textContent = e.message;
      checkoutBtn.disabled = false;
      $('[data-checkout-label]', sheet).textContent = 'Checkout';
    }
  });
  // Coming back from Stripe with the back button: re-enable the button
  addEventListener('pageshow', (e) => {
    if (e.persisted) { checkoutBtn.disabled = false; $('[data-checkout-label]', sheet).textContent = 'Checkout'; }
  });

  // Back from Stripe Checkout
  const result = new URLSearchParams(location.search).get('checkout');
  if (result) {
    history.replaceState(null, '', location.pathname + location.hash);
    if (result === 'success') {
      const ships = [...new Set(bag.map((l) => skuInfo(l.sku).product))]
        .filter((p) => p.preorder?.shipsFrom)
        .map((p) => `${p.short}s ship from ${p.preorder.shipsFrom}.`);
      bag = [];
      setTimeout(() => say(['Thank you. Your order is in, and a receipt is on its way to your email.', ...ships].join(' ')), 600);
    } else if (result === 'cancelled') {
      // give back what that checkout was holding, then show fresh stock
      let id = null;
      try { id = sessionStorage.getItem(CS_KEY); } catch {}
      if (id) fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cancel: id }) })
        .catch(() => {})
        .finally(() => refreshStock());
      setTimeout(() => say('Checkout cancelled. Your bag is still here.'), 600);
    }
    try { sessionStorage.removeItem(CS_KEY); } catch {}
  }

  render();
  refreshStock();
  return { left, add, say, open, maxQty };
}
