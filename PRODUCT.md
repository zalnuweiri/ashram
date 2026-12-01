# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People buying Al-Ashram's current tee. The owner asked not to target or describe an audience on the site.

## Product Purpose

A barebones shop that sells one product at a time: show the current tee well and make buying it easy. Success means a visitor sees the shirt and can buy it with as little in the way as possible.

## Capabilities and Constraints

- One product at a time. Size selection and add to bag.
- Checkout isn't connected yet. The owner plans to connect Stripe, Squarespace or something similar, so the buy step must hand off cleanly to an external checkout.
- English only.
- Stack: Vite, vanilla JS, GSAP and Lenis (existing codebase).
- Undecided: price, product name, fabric details and checkout provider.

## Brand Commitments

- Name: Al-Ashram. The logo is the gothic "Al-Ashram" lettering traced from the brand's own shirt print (`public/brand/al-ashram-logo.svg`).
- Keep the tie-dye. The owner explicitly said to keep it.
- Use the Shepherd (Rai) tatreez motif from the owner's tatreez motif library (`~/Desktop/latestsitedesign/tatreez-portfolio/src/stitch/motifs.ts`).
- Facts the owner confirmed: Palestinian-owned, and proceeds go to Palestinian causes. The site does not have to say either. The owner wants no "about us" copy, so don't add brand statements.

## Evidence on Hand

- Product images: 3D renders of the white oversized tee, front and back (`source/`), built into `public/products/` by `source/build-product-images.py`. The back art follows the flat layout (`source/flat-layout.png`), which the owner says has the correct size and placement.
- Original logo shirt photo: `source/logo-shirt-photo.webp`.
- No testimonials, press, reviews or customer counts. Don't invent any.

## Product Principles

- The shirt is the page. Everything else serves seeing it and buying it.
- Barebones copy: product facts and buying, nothing about the company.
- Never claim causes, origins or impact on the page unless the owner asks for it.
