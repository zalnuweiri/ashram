import '@fontsource/libre-baskerville/400.css';
import '@fontsource-variable/ibm-plex-sans';
import '@fontsource/ibm-plex-mono/400.css';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStar, starSvg } from './star.js';
import { PRODUCTS } from './product.js';
import { createShop, money, renderPreorder } from './shop.js';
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

// Direct product pages: /drop-03 (the tee; also /shop, or any link to #shop) and
// /drop-04/ (the hat) open straight on the shop: no intro, no star, just the product.
const productOnly = /^\/(drop-03|drop-04|shop)\/?$/.test(location.pathname) || location.hash === '#shop';
const startOn = /^\/drop-04/.test(location.pathname) ? 'hat' : 'tee';
root.classList.toggle('product-only', productOnly);
if (productOnly) {
  $('.bar-logo').setAttribute('href', '/');
  $('.bar-logo').setAttribute('aria-label', 'Al-Ashram home');
  $('[data-home]').hidden = false;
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

  // Header (logo + bag) stays on screen the whole time; it only turns light over the ivory
  const sr = shop.getBoundingClientRect();
  header.classList.toggle('on-light', sr.top <= 40 || (flood > 0.6 && heroVisible));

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

/* ---------------- the products: tee and hat, one section ---------------- */
// The bag, stock and checkout live in shop.js. This section shows one product at a
// time; the switch at the top swaps between them (data from src/product.js).
let current = PRODUCTS[startOn];
const store = createShop({
  from: () => (productOnly ? current.page : '/'),
  lenis,
  onStock: () => paintSizes(),
  scrollTo: (href) => (lenis ? lenis.scrollTo(href, { duration: 1.6, offset: -90 }) : $(href).scrollIntoView()),
});
const { left } = store;

const LOW = 3;
const cells = $('[data-sizes]');
const sizeLabel = $('[data-size-label]');
const switchBox = $('[data-switch]');
cells.setAttribute('role', 'radiogroup');
cells.setAttribute('aria-label', 'Size');
let size = null;

// the eight-point khatam star (two squares, one turned 45°): the shop's mark for what's chosen
const STAR = 'M12.00 0.00 L15.51 3.51 L20.49 3.51 L20.49 8.49 L24.00 12.00 L20.49 15.51 L20.49 20.49 L15.51 20.49 L12.00 24.00 L8.49 20.49 L3.51 20.49 L3.51 15.51 L0.00 12.00 L3.51 8.49 L3.51 3.51 L8.49 3.51Z';
// the switch: one big card per product, so it's obvious there's more than the tee
switchBox.innerHTML = Object.values(PRODUCTS).map((p) => `
  <button type="button" class="pick" data-product="${p.id}" aria-pressed="false">
    <span class="pick-img"><img src="${p.cutout}" alt="" width="96" height="96" /></span>
    <span class="pick-text"><b>${p.short}</b><em>${money(p.price)}</em></span>
    <svg class="pick-star" viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR}" /><path d="M12 6.6L13.6 10.4L17.4 12L13.6 13.6L12 17.4L10.4 13.6L6.6 12L10.4 10.4Z" fill="#efe6d2" /></svg>
  </button>`).join('');
const markSwitch = () => {
  $$('[data-product]', switchBox).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.product === current.id)));
};

const labelOf = (sku) => current.sizes.find((s) => s.sku === sku)?.label ?? sku;

function renderProduct() {
  const p = current;
  $('[data-product-name]').textContent = p.name;
  $('[data-product-price]').textContent = money(p.price);
  $('[data-add-price]').textContent = money(p.price);
  $('[data-product-shipping]').innerHTML = p.shipping ? `+ ${money(p.shipping)} shipping` : '<strong>Shipping included</strong>';
  $('[data-product-drop]').textContent = p.drop;
  $('[data-product-blurb]').textContent = p.blurb;
  renderPreorder($('[data-preorder]'), p);
  $('[data-product-specs]').innerHTML = p.specs.map((s) => `<li>${s}</li>`).join('');

  const isTee = p.id === 'tee';
  $('[data-tee]').hidden = !isTee;
  $('[data-hat]').hidden = isTee;
  $('[data-media]').classList.toggle('is-hat', !isTee);
  $('[data-sides]').classList.toggle('is-off', !isTee);

  // sizes: one-size products come with their only size already picked
  size = p.sizes.length === 1 ? p.sizes[0].sku : null;
  cells.classList.toggle('one', p.sizes.length === 1);
  cells.replaceChildren(...p.sizes.map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cell';
    b.textContent = s.label;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(s.sku === size));
    b.dataset.size = s.sku;
    b.addEventListener('click', () => {
      size = s.sku;
      $$('.cell', cells).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      sizeStatus();
    });
    return b;
  }));
  markSwitch();
  paintSizes();

  if (productOnly) {
    document.title = `${p.drop}: ${p.name} · Al-Ashram`;
    if (location.pathname !== p.page) history.replaceState(null, '', p.page + location.search + (location.hash === '#intl' ? '#intl' : ''));
  }
}

function sizeStatus() {
  sizeLabel.classList.remove('warn');
  const all = current.sizes;
  if (all.every((s) => left[s.sku] <= 0)) { sizeLabel.textContent = 'Sold out'; sizeLabel.classList.add('warn'); return; }
  if (size) {
    const n = left[size];
    const what = all.length === 1 ? labelOf(size) : `${labelOf(size)} selected`;
    sizeLabel.textContent = n <= LOW ? `${what} · only ${n} left` : what;
    return;
  }
  const out = all.filter((s) => left[s.sku] <= 0).map((s) => s.label);
  sizeLabel.textContent = out.length ? `Pick one · ${out.join(', ')} sold out` : 'Pick one';
}
function paintSizes() {
  $$('.cell', cells).forEach((b) => {
    const out = left[b.dataset.size] <= 0;
    b.disabled = out;
    if (out) b.setAttribute('aria-label', `${labelOf(b.dataset.size)}, sold out`);
    else b.removeAttribute('aria-label');
    if (out && size === b.dataset.size) { size = null; b.setAttribute('aria-checked', 'false'); }
  });
  const soldOut = current.sizes.every((s) => left[s.sku] <= 0);
  $('[data-add]').disabled = soldOut;
  $('[data-add-label]').textContent = soldOut ? 'Sold out' : 'Add to bag';
  // the tabs say it too, so nobody has to open the hat to learn it's gone
  Object.values(PRODUCTS).forEach((p) => {
    const em = switchBox.querySelector(`[data-product="${p.id}"] em`);
    if (!em) return;
    const gone = p.sizes.every((s) => left[s.sku] <= 0);
    em.textContent = gone ? 'Sold out' : money(p.price);
    em.classList.toggle('out', gone);
  });
  sizeStatus();
}
renderProduct();

// swapping products: the old one slips out, the new one settles in
let swapping = null;
switchBox.addEventListener('click', (e) => {
  const b = e.target.closest('[data-product]');
  if (!b || b.dataset.product === current.id) return;
  current = PRODUCTS[b.dataset.product];
  markSwitch();
  if (reduced) return renderProduct();
  swapping?.kill();
  const parts = ['[data-media]', '.info > *'];
  swapping = gsap.timeline()
    .to(parts, { opacity: 0, y: 12, duration: 0.22, ease: 'power2.in', stagger: 0.015 })
    .add(renderProduct)
    .fromTo(parts, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.035 });
});

const bagBtn = $('[data-bag]');
$('[data-add]').addEventListener('click', () => {
  if (!size) {
    sizeLabel.textContent = 'Pick a size first';
    sizeLabel.classList.add('warn');
    if (!reduced) gsap.fromTo(cells, { x: -7 }, { x: 0, duration: 0.55, ease: 'elastic.out(1, 0.3)' });
    $('.cell:not(:disabled)', cells)?.focus();
    return;
  }
  if (store.add(size) && !reduced) gsap.fromTo(bagBtn, { scale: 1.18 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' });
});

// Arriving at /drop-03#intl (the bag's "Ask us" link): open the shipping form
if (location.hash === '#intl') {
  $('[data-intl]').open = true;
  requestAnimationFrame(() => $('#intl').scrollIntoView());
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
  gsap.set(['.gallery', '.switch'], { opacity: 0, y: 30 });
  gsap.timeline({ scrollTrigger: { trigger: '#shop', start: 'top 40%', once: true } })
    .to('.gallery', { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, 0)
    .to('.switch', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, 0.08)
    .to('.info > *', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06 }, 0.15);
}

addEventListener('load', () => ScrollTrigger.refresh());
motionQuery.addEventListener('change', () => location.reload());

/* ---------------- international shipping requests (emailed via /api/form) ---------------- */
wireForm($('[data-intl-form]'), $('[data-intl-status]'), "Thanks. We'll email you about shipping.");
