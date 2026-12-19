# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People buying from Al-Ashram's current drop: friends, supporters and people who hear about the fundraiser (in person at events, from shared links and QR codes). Mostly on phones. The owner asked not to target or describe an audience on the site.

## Product Purpose

A small shop for a Palestinian-owned streetwear label running a family fundraiser: all proceeds go directly to a family in Gaza. It sells a few pieces at a time, released as numbered drops. Success means a visitor sees the pieces, wants one, and buys it in a couple of taps.

## Capabilities and Constraints

- Current drops: Drop 03, the tee ($45, shipping included, sizes S to 2XL, pre-order shipping from Dec 27) and Drop 04, the hat ($30, one size, plus a flat $10 shipping per order containing a hat, pre-order shipping from Jan 2, only 3 made). Both also available in person at the Dec 19 NYC fundraiser. Data lives in src/product.js; never hard-code it in markup.
- One bag for everything; Stripe Checkout (live). Ships to US addresses; international buyers use the "Shipping outside the US?" request form.
- Live stock per size from Stripe; sold-out states must show.
- Pages: / (the star intro, then the shop), /drop-03 (shop opened on the tee), /drop-04/ (shop opened on the hat). Same page, same section.
- English only. Stack: Vite, vanilla JS, GSAP, Lenis. Host-agnostic server code (Cloudflare Pages now).

## Brand Commitments

- Name: Al-Ashram. Marks: the gothic straight wordmark (public/brand/wordmark-*.svg) and the globe-in-star logo (public/brand/globe-star.webp). Identity kit: ~/Downloads/al_ashram_identity_starter/ (palette: oxblood #9D211F, carbon #171714, archive ivory #EFE6D2, olive #464F35, indigo #26354D, Jaffa orange #CB7736; type: Libre Baskerville headings, IBM Plex Sans/Mono UI).
- Aesthetic direction (owner, 2026-12-19): Palestinian / Arab inspired. Tatreez has partly delivered this; the owner welcomes other grounded Palestinian and Arab visual traditions (posters, Jaffa crate labels, keffiyeh, archive photography, ceramics, signage…). Nothing from the front page needs to repeat verbatim, but the shop must feel like the same label.
- The front page (tatreez star intro, archival photograph dive) is approved and stays as it is.
- Star / tatreez colours are documented southern-Palestine thread colours; never reduce the palette to red/white or red/black only. Stitches are solid pixels, never X stitches.
- No about-us copy and no invented claims. The two real statements are "Family fundraiser" and "100% of proceeds go directly to family in Gaza." The tee's artwork is by Burhan Karkoutly.
- No Arabic lettering until the owner confirms spelling with a native speaker.
- The owner dislikes bold uppercase IBM Plex Sans buttons, X stitches and "mercury" or dripping effects.

## Evidence on Hand

- Product photos: the tee front/back (public/products/shirt-front.webp, shirt-back.webp, transparent) and the hat (public/products/hat.webp, transparent cut-out from source/hat-studio.webp).
- The archival group photograph (public/archive/photo.jpg).
- No testimonials, press, reviews or sales counts. Don't invent any.

## Product Principles

- The pieces are the page. Everything else serves seeing them and buying them.
- Barebones copy: product facts and buying, nothing about the company beyond the two real statements.
- Never claim causes, origins or impact beyond what the owner wrote.
