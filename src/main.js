import '@fontsource/libre-baskerville/400.css';
import '@fontsource-variable/ibm-plex-sans';
import '@fontsource/ibm-plex-mono/400.css';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStar, starSvg } from './star.js';
import { PRODUCT } from './product.js';
import { wireForm } from './forms.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.clearScrollMemory('manual'); // the intro always starts at the top
scrollTo(0, 0);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const range = (v, a, b) => clamp01((v - a) / (b - a));
const smooth = (v, a, b) => { const t = range(v, a, b); return t * t * (3 - 2 * t); };
const bell = (v) => Math.sin(Math.PI * clamp01(v));

const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = motionQuery.matches;
const root = document.documentElement;
root.classList.toggle('reduced', reduced);
$('[data-year]').textContent = new Date().getFullYear();

// Direct product page: /drop-03 (also /shop, or any link to #shop) opens straight
// on the tee: no intro, no star, just the product.
const productOnly = /^\/(drop-03|shop)\/?$/.test(location.pathname) || location.hash === '#shop';
root.classList.toggle('product-only', productOnly);
if (productOnly) {
  document.title = `${PRODUCT.drop}: ${PRODUCT.name} · Al-Ashram`;
  $('.bar-logo').setAttribute('href', '/');
  $('.bar-logo').setAttribute('aria-label', 'Al-Ashram home');
  if (location.pathname !== '/drop-03') history.replaceState(null, '', '/drop-03' + location.search);
}

/* ---------------- smooth scroll ---------------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ duration: 1.15, smoothWheel: true, wheelMultiplier: 0.95 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
$$('a[href^="#"]').forEach((a) =>
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const el = id === '#top' ? document.body : $(id);
    if (!el) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: id === '#shop' ? 3.2 : 1.8 });
    else el.scrollIntoView();
  })
);

/* ---------------- the star ---------------- */
const stage = $('.stage');
const star = productOnly ? null : createStar($('.stage-canvas'));
if (!productOnly) {
  $('[data-fallback]').innerHTML = starSvg();
  if (!star) root.classList.add('no-webgl');
}
star?.setReduced(reduced);

const header = $('[data-bar]');
const hero = $('.hero');
const heroStage = $('.hero-stage');
const shop = $('#shop');
const callouts = $$('.callout');
const unpick = $('.unpick');

let vw = innerWidth, vh = innerHeight;
function layout() { vw = innerWidth; vh = innerHeight; star?.resize(); }
addEventListener('resize', () => { layout(); ScrollTrigger.refresh(); });
layout();

function stickyProgress(el) {
  const r = el.getBoundingClientRect();
  return clamp01(-r.top / Math.max(1, r.height - vh));
}

/* pointer + click */
let heroInteractive = true;
addEventListener('pointermove', (e) => {
  if (!star || e.pointerType === 'touch') return;
  star.setPointer((e.clientX / vw - 0.5) * 2, (e.clientY / vh - 0.5) * 2);
  document.body.classList.toggle('over-star', heroInteractive && star.hit(e.clientX, e.clientY));
}, { passive: true });
document.addEventListener('pointerleave', () => star?.setPointer(0, 0));

function togglePulse(force) {
  if (!star) return;
  const on = force ?? !star.pulseOn;
  star.setPulse(on);
  unpick.setAttribute('aria-pressed', String(on));
  unpick.querySelector('span').textContent = on ? 'Restitch the star' : 'Unpick the star';
}
unpick.addEventListener('click', () => togglePulse());
addEventListener('click', (e) => {
  if (!star || !heroInteractive || e.target.closest('a, button, .shop')) return;
  if (star.hit(e.clientX, e.clientY)) togglePulse();
});

/* ---------------- per-frame choreography ---------------- */
let lastY = scrollY;
let headerHidden = false;

function frame(time, deltaMs) {
  const dt = Math.min(0.05, (deltaMs || 16) / 1000);
  const portrait = vh > vw;

  const hp = reduced ? 0 : stickyProgress(hero);
  const heroVisible = hero.getBoundingClientRect().bottom > 0;
  const lockOut = range(hp, 0.02, 0.16);
  const calloutsOn = smooth(hp, 0.3, 0.38) * (1 - smooth(hp, 0.6, 0.68));
  const flood = range(hp, 0.82, 0.92); // the photograph opens out of the centre stitch, then holds
  heroStage.style.setProperty('--lock', lockOut.toFixed(3));
  heroStage.style.setProperty('--callouts', calloutsOn.toFixed(3));
  heroStage.style.setProperty('--flood', flood.toFixed(3));
  heroStage.style.setProperty('--hero-p', hp.toFixed(4));
  heroInteractive = hp < 0.04;
  star?.setPointerEnabled(heroInteractive || !heroVisible);
  if (!heroInteractive && star?.pulseOn) togglePulse(false);

  // Header: light over the ivory, hides going down, returns going up
  const sr = shop.getBoundingClientRect();
  header.classList.toggle('on-light', sr.top <= 40 || (flood > 0.6 && heroVisible));
  const y = scrollY;
  const goingDown = y > lastY + 2, goingUp = y < lastY - 2;
  if (goingDown && y > 160 && !headerHidden) { headerHidden = true; header.classList.add('is-hidden'); }
  if ((goingUp || y < 160) && headerHidden) { headerHidden = false; header.classList.remove('is-hidden'); }
  lastY = y;

  if (!star) return;
  const t = star.target;
  let opacity = 0;
  if (heroVisible) {
    opacity = 1;
    const turn = bell(range(hp, 0.03, 0.78));
    t.size = portrait ? 0.34 : 0.44;
    t.shiftX = 0;
    t.shiftY = (portrait ? 0.13 : 0.12) * (1 - smooth(hp, 0.58, 0.76));
    t.explode = smooth(hp, 0.04, 0.4) * (1 - smooth(hp, 0.66, 0.8) * 0.35);
    t.spin = 0.62 * turn;
    t.tilt = -0.3 * turn;
    t.coreForward = smooth(hp, 0.62, 0.8) * 0.1;
    t.dive = range(hp, 0.66, 0.9);
    t.field = 1;
  }

  stage.style.opacity = opacity.toFixed(3);
  if (opacity < 0.02) { star.snap(); return; }

  star.render(dt);

  // Exploded-diagram callouts follow the geometry
  if (calloutsOn > 0.01 && heroVisible) {
    const a = star.anchors();
    const halfW = t.size * vh * 0.62; // the opened-out star, in px from its centre
    const narrow = vw < 700;
    callouts.forEach((c) => {
      const p = a[c.dataset.anchor];
      // On phones there's no room beside the star: the top label stands above
      // its point, and the proceeds line drops below the star, both centred.
      const above = narrow && c.dataset.anchor === 'top';
      const below = narrow && c.dataset.anchor === 'core';
      c.classList.toggle('is-above', above);
      c.classList.toggle('is-below', below);
      if (above || below) {
        const span = c.querySelector('span');
        const gutter = 20;
        const w = span.offsetWidth;
        const leftEdge = Math.min(Math.max(gutter, p.x - w / 2), vw - gutter - w);
        const starBottom = 2 * a.center.y - a.top.y; // the star is symmetric about its centre
        const reach = above ? 26 : starBottom - p.y + 24;
        c.style.setProperty('--reach', `${Math.max(24, reach).toFixed(0)}px`);
        c.style.setProperty('--shift', `${(leftEdge - p.x).toFixed(1)}px`);
        c.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
        return;
      }
      const left = c.dataset.anchor === 'top' || p.x < a.center.x - 2;
      // the leader line runs out past the star's edge so the label sits on clear ground
      const label = c.querySelector('span').offsetWidth;
      const room = (left ? p.x : vw - p.x) - label - 34; // keep the label on screen
      const reach = Math.max(24, Math.min(halfW - Math.abs(p.x - a.center.x) + 28, room));
      c.classList.toggle('is-left', left);
      c.style.setProperty('--reach', `${reach.toFixed(0)}px`);
      c.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    });
  }
}
gsap.ticker.add(frame);

/* ---------------- intro: the centre stitch first, then the rings work outward ---------------- */
function finishIntro() {
  document.body.classList.remove('is-loading');
  document.body.classList.add('is-ready');
  lenis?.start();
}

if (!star || reduced) {
  if (star) star.intro.t = 1;
  finishIntro();
} else {
  scrollTo(0, 0);
  lenis?.scrollTo(0, { immediate: true, force: true });
  lenis?.stop();
  const count = $('.intro-count');
  const counter = { v: 0 };
  const tl = gsap.timeline({ onComplete: finishIntro });
  tl.to(counter, { v: 100, duration: 2.1, ease: 'power2.inOut', onUpdate: () => { count.textContent = String(Math.round(counter.v)).padStart(2, '0'); } }, 0);
  tl.to(star.intro, { t: 1, duration: 2.3, ease: 'none' }, 0.25);
  tl.add(() => document.body.classList.add('is-revealing'), 1.6);
  const sweep = { v: -2.2 };
  tl.to(sweep, { v: 2.2, duration: 1.5, ease: 'power2.inOut', onUpdate: () => star.setSweep(sweep.v) }, 2.0);
  tl.add(finishIntro, 2.35);

  const skip = () => { if (tl.progress() < 1) tl.progress(1); };
  addEventListener('wheel', skip, { once: true, passive: true });
  addEventListener('keydown', skip, { once: true });
  addEventListener('touchstart', skip, { once: true, passive: true });
}

// Occasional light pass across the thread while idle at the top
if (star && !reduced) {
  const pass = () => {
    if (heroInteractive && !document.hidden) {
      const s = { v: -2.2 };
      gsap.to(s, { v: 2.2, duration: 1.6, ease: 'power2.inOut', onUpdate: () => star.setSweep(s.v) });
    }
    gsap.delayedCall(7 + Math.random() * 4, pass);
  };
  gsap.delayedCall(9, pass);
}

/* ---------------- product ---------------- */
const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: PRODUCT.currency, maximumFractionDigits: 0 }).format(n);
$('[data-product-name]').textContent = PRODUCT.name;
$('[data-product-price]').textContent = money(PRODUCT.price);
$('[data-add-price]').textContent = money(PRODUCT.price);
$('[data-product-blurb]').textContent = PRODUCT.blurb;
$('[data-product-drop]').textContent = PRODUCT.drop;
if (PRODUCT.preorder) {
  const { note, event } = PRODUCT.preorder;
  const box = $('[data-preorder]');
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
$('[data-product-specs]').innerHTML = PRODUCT.specs.map((s) => `<li>${s}</li>`).join('');

let size = null;
// Live stock per size. Starts from product.js, then /api/stock fills in the real
// numbers from Stripe. Checkout re-checks on the server, so this is for display.
const left = Object.fromEntries(PRODUCT.sizes.map((s) => [s.label, s.stock]));
const LOW = 3;
const cells = $('[data-sizes]');
const sizeLabel = $('[data-size-label]');
cells.setAttribute('role', 'radiogroup');
cells.setAttribute('aria-label', 'Size');
PRODUCT.sizes.forEach((s) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'cell';
  b.textContent = s.label;
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', 'false');
  b.dataset.size = s.label;
  b.addEventListener('click', () => {
    size = s.label;
    $$('.cell', cells).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    sizeStatus();
  });
  cells.appendChild(b);
});
function sizeStatus() {
  sizeLabel.classList.remove('warn');
  if (size) {
    const n = left[size];
    sizeLabel.textContent = n <= LOW ? `${size} selected · only ${n} left` : `${size} selected`;
    return;
  }
  const out = PRODUCT.sizes.filter((s) => left[s.label] <= 0).map((s) => s.label);
  sizeLabel.textContent = out.length === PRODUCT.sizes.length ? 'Sold out' : out.length ? `Pick one · ${out.join(', ')} sold out` : 'Pick one';
}
function paintSizes() {
  $$('.cell', cells).forEach((b) => {
    const out = left[b.dataset.size] <= 0;
    b.disabled = out;
    if (out) b.setAttribute('aria-label', `${b.dataset.size}, sold out`);
    else b.removeAttribute('aria-label');
    if (out && size === b.dataset.size) { size = null; b.setAttribute('aria-checked', 'false'); }
  });
  const all = PRODUCT.sizes.every((s) => left[s.label] <= 0);
  $('[data-add]').disabled = all;
  sizeStatus();
}
paintSizes();

const toast = $('[data-toast]');
let toastT;
function say(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => toast.classList.remove('show'), Math.max(3400, msg.length * 70));
}
/* ---------------- the bag + Stripe Checkout ---------------- */
// Lines are { size, qty }. Kept in this browser only, so a refresh or a
// cancelled checkout doesn't lose them. Prices are never trusted from here:
// the server reprices everything from src/product.js.
const BAG_KEY = 'al-ashram:bag';
const store = {
  read() { try { return JSON.parse(localStorage.getItem(BAG_KEY)) || []; } catch { return []; } },
  write(v) { try { localStorage.setItem(BAG_KEY, JSON.stringify(v)); } catch {} },
};
let bag = store.read().filter((l) => l.size in left && Number.isInteger(l.qty) && l.qty > 0);
const maxQty = (s) => Math.min(10, Math.max(0, left[s]));

const sheet = $('[data-sheet]');
const linesEl = $('[data-lines]');
const bagBtn = $('[data-bag]');
const checkoutBtn = $('[data-checkout]');
const checkoutErr = $('[data-checkout-error]');
const count = () => bag.reduce((n, l) => n + l.qty, 0);

function renderBag() {
  const n = count();
  $('[data-bag-count]').textContent = n;
  bagBtn.setAttribute('aria-label', `Bag, ${n} item${n === 1 ? '' : 's'}`);
  $('[data-empty]').hidden = n > 0;
  $('[data-foot]').hidden = n === 0;
  $('[data-subtotal]').textContent = money(n * PRODUCT.price);
  linesEl.innerHTML = bag.map((l, i) => `
    <li class="line">
      <img src="/products/shirt-thumb.jpg" alt="" width="800" height="800" />
      <div class="line-info">
        <p class="line-name">${PRODUCT.name}</p>
        <p class="line-size">Size ${l.size}</p>
        <div class="qty" role="group" aria-label="Quantity, size ${l.size}">
          <button type="button" data-qty="${i}" data-d="-1" aria-label="One fewer">−</button>
          <span aria-live="polite">${l.qty}</span>
          <button type="button" data-qty="${i}" data-d="1" aria-label="One more"${l.qty >= maxQty(l.size) ? ' disabled' : ''}>+</button>
        </div>
      </div>
      <div class="line-end">
        <p class="line-price">${money(l.qty * PRODUCT.price)}</p>
        <button type="button" class="line-remove" data-remove="${i}">Remove</button>
      </div>
    </li>`).join('');
  store.write(bag);
}
linesEl.addEventListener('click', (e) => {
  const q = e.target.closest('[data-qty]');
  const r = e.target.closest('[data-remove]');
  if (q) {
    const l = bag[+q.dataset.qty];
    l.qty = Math.max(0, Math.min(maxQty(l.size), l.qty + Number(q.dataset.d)));
    if (!l.qty) bag.splice(+q.dataset.qty, 1);
  } else if (r) bag.splice(+r.dataset.remove, 1);
  else return;
  checkoutErr.textContent = '';
  renderBag();
});
renderBag();

/** Take in live stock: repaint sizes, and trim the bag to what's actually left. */
function applyStock(next) {
  for (const k of Object.keys(left)) if (Number.isInteger(next?.[k])) left[k] = next[k];
  paintSizes();
  const changes = [];
  bag = bag.filter((l) => {
    const cap = maxQty(l.size);
    if (cap <= 0) { changes.push(`size ${l.size} sold out`); return false; }
    if (l.qty > cap) { changes.push(`only ${cap} left in size ${l.size}`); l.qty = cap; }
    return true;
  });
  renderBag();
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
refreshStock();

function openBag() {
  checkoutErr.textContent = '';
  refreshStock();
  lenis?.stop();
  sheet.showModal();
}
function closeBag() { sheet.close(); }
sheet.addEventListener('close', () => { if (!document.body.classList.contains('is-loading')) lenis?.start(); });
sheet.addEventListener('click', (e) => { if (e.target === sheet) closeBag(); }); // backdrop
$$('[data-sheet-close]').forEach((el) => el.addEventListener('click', (e) => {
  closeBag();
  const href = el.getAttribute('href');
  if (href === '#shop' || href === '#intl') {
    e.preventDefault();
    if (href === '#intl') $('[data-intl]').open = true;
    lenis ? lenis.scrollTo(href, { duration: 1.6, offset: -90 }) : $(href).scrollIntoView();
  }
}));
bagBtn.addEventListener('click', openBag);

$('[data-add]').addEventListener('click', () => {
  if (!size) {
    sizeLabel.textContent = 'Pick a size first';
    sizeLabel.classList.add('warn');
    if (!reduced) gsap.fromTo(cells, { x: -7 }, { x: 0, duration: 0.55, ease: 'elastic.out(1, 0.3)' });
    $('.cell:not(:disabled)', cells)?.focus();
    return;
  }
  const line = bag.find((l) => l.size === size);
  if ((line?.qty || 0) >= maxQty(size)) {
    say(left[size] > 0 ? `That's all we have in size ${size}.` : `Size ${size} is sold out.`);
    return;
  }
  if (line) line.qty += 1;
  else bag.push({ size, qty: 1 });
  renderBag();
  if (!reduced) gsap.fromTo(bagBtn, { scale: 1.18 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' });
  say(`Size ${size} is in your bag.`);
});

checkoutBtn.addEventListener('click', async () => {
  if (!bag.length || checkoutBtn.disabled) return;
  checkoutBtn.disabled = true;
  checkoutErr.textContent = '';
  $('[data-checkout-label]').textContent = 'Opening secure checkout…';
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items: bag, from: productOnly ? '/drop-03' : '/' }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409 && data.left) applyStock(data.left); // sold out while they were shopping
    if (!res.ok || !data.url) throw new Error(data.error || 'Checkout could not open. Please try again.');
    try { sessionStorage.setItem('al-ashram:cs', data.id); } catch {}
    location.assign(data.url);
  } catch (e) {
    checkoutErr.textContent = e.message;
    checkoutBtn.disabled = false;
    $('[data-checkout-label]').textContent = 'Checkout';
  }
});
// Coming back from Stripe with the back button: re-enable the button
addEventListener('pageshow', (e) => {
  if (e.persisted) { checkoutBtn.disabled = false; $('[data-checkout-label]').textContent = 'Checkout'; }
});

// Back from Stripe Checkout
{
  const params = new URLSearchParams(location.search);
  const result = params.get('checkout');
  if (result) {
    history.replaceState(null, '', location.pathname);
    if (result === 'success') {
      bag = [];
      renderBag();
      setTimeout(() => say(`Thank you. Your order is in, and a receipt is on its way to your email.${PRODUCT.preorder ? ' It ships from December 27.' : ''}`), 600);
    } else if (result === 'cancelled') {
      // give back the shirts that checkout was holding, then show fresh stock
      let id = null;
      try { id = sessionStorage.getItem('al-ashram:cs'); } catch {}
      if (id) fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cancel: id }) })
        .catch(() => {})
        .finally(() => refreshStock());
      setTimeout(() => say('Checkout cancelled. Your bag is still here.'), 600);
    }
    try { sessionStorage.removeItem('al-ashram:cs'); } catch {}
  }
}

/* ---------------- the tee: front / back, drag to turn ---------------- */
const tee = $('[data-tee]');
const inner = $('[data-tee-inner]');
const turn = { rot: 0 };
const applyTurn = () => {
  inner.style.transform = `rotateY(${turn.rot}deg)`;
  const back = Math.round(turn.rot / 180) % 2 !== 0;
  $$('[data-side]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.side === 'back') === back)));
};
applyTurn();
function settle(target, dur = 0.9) {
  gsap.to(turn, { rot: target, duration: reduced ? 0 : dur, ease: 'power3.out', onUpdate: applyTurn, overwrite: true });
}
$$('[data-side]').forEach((b) =>
  b.addEventListener('click', () => {
    const k = Math.round(turn.rot / 180);
    if ((b.dataset.side === 'back') === (k % 2 !== 0)) return;
    settle((k + 1) * 180);
  })
);
let drag = null;
tee.addEventListener('pointerdown', (e) => {
  gsap.killTweensOf(turn);
  drag = { x: e.clientX, rot: turn.rot, last: e.clientX, v: 0, t: performance.now() };
  tee.setPointerCapture(e.pointerId);
  document.body.classList.add('dragging');
});
tee.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const now = performance.now();
  drag.v = (e.clientX - drag.last) / Math.max(1, now - drag.t);
  drag.last = e.clientX;
  drag.t = now;
  turn.rot = drag.rot + (e.clientX - drag.x) * 0.55;
  applyTurn();
});
const endDrag = () => {
  if (!drag) return;
  const fling = turn.rot + drag.v * 160;
  drag = null;
  document.body.classList.remove('dragging');
  settle(Math.round(fling / 180) * 180, 1.1);
};
tee.addEventListener('pointerup', endDrag);
tee.addEventListener('pointercancel', endDrag);

/* ---------------- the shop settles in ---------------- */
if (!reduced) {
  gsap.set('.info > *', { opacity: 0, y: 22 });
  gsap.set('.view', { opacity: 0, y: 30 });
  gsap.timeline({ scrollTrigger: { trigger: '#shop', start: 'top 40%', once: true } })
    .to('.view', { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, 0)
    .to('.info > *', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06 }, 0.15);
}

addEventListener('load', () => ScrollTrigger.refresh());
motionQuery.addEventListener('change', () => location.reload());

/* ---------------- international shipping requests (Netlify Forms) ---------------- */
wireForm($('[data-intl-form]'), $('[data-intl-status]'), "Thanks. We'll email you about shipping.");
