---
name: Al-Ashram
description: A quiet, exact shop for a Palestinian-owned fundraiser label, with Arab craft only where the accents go.
colors:
  oxblood: "#9d211f"
  oxblood-deep: "#7a1816"
  ember: "#c42e28"
  carbon: "#171714"
  carbon-soft: "#4b463c"
  archive-ivory: "#efe6d2"
  sand: "#e4d9c1"
  khatam-ochre: "#b89c70"
  recess-tan: "#cdbb98"
  hairline: "rgb(23 23 20 / .16)"
  muted-stone: "#a39b8b"
  faint-stone: "#6c665b"
typography:
  display:
    fontFamily: "Libre Baskerville, Georgia, serif"
    fontSize: "clamp(32px, 3.2vw, 46px)"
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Libre Baskerville, Georgia, serif"
    fontSize: "26px"
    fontWeight: 400
    lineHeight: 1
    fontFeature: "tnum"
  title:
    fontFamily: "Libre Baskerville, Georgia, serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1
  body:
    fontFamily: "IBM Plex Sans Variable, IBM Plex Sans, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "IBM Plex Sans Variable, IBM Plex Sans, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.5
rounded:
  thumb: "8px"
  field: "10px"
  control: "12px"
  tab: "14px"
  pill: "999px"
spacing:
  gutter: "clamp(16px, 4vw, 56px)"
  cell-gap: "8px"
  tab-gap: "10px"
  stack: "14px"
components:
  button-primary:
    backgroundColor: "{colors.oxblood}"
    textColor: "#ffffff"
    typography: "{typography.title}"
    rounded: "{rounded.control}"
    padding: "0 22px"
    height: "58px"
  button-primary-hover:
    backgroundColor: "{colors.oxblood-deep}"
  button-primary-sold-out:
    backgroundColor: "transparent"
    textColor: "{colors.carbon-soft}"
    rounded: "{rounded.control}"
  button-secondary:
    backgroundColor: "{colors.carbon}"
    textColor: "{colors.archive-ivory}"
    rounded: "{rounded.control}"
    padding: "0 24px"
    height: "46px"
  size-chip:
    backgroundColor: "rgb(255 255 255 / .3)"
    textColor: "{colors.carbon}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    height: "50px"
  size-chip-selected:
    backgroundColor: "{colors.carbon}"
    textColor: "{colors.archive-ivory}"
  product-tab:
    backgroundColor: "rgb(255 255 255 / .28)"
    textColor: "{colors.carbon}"
    rounded: "{rounded.tab}"
    padding: "8px 14px 8px 8px"
  product-tab-selected:
    backgroundColor: "rgb(255 255 255 / .62)"
  input:
    backgroundColor: "rgb(255 255 255 / .5)"
    textColor: "{colors.carbon}"
    rounded: "{rounded.field}"
    padding: "11px 13px"
---

# Design System: Al-Ashram

## Overview

**Creative North Star: "The Niche and the Star"**

A quiet, exact product page on a lime-washed ivory wall. The product and the buy path lead; Palestinian and Arab craft appears only where a store would normally spend an accent: the pointed-arch niche the garment stands in, the eight-point khatam star that marks what is chosen, and the keffiyeh band that closes the shop. Everything else is category-standard commerce at full craft: clear tabs, a legible price row, honest size chips, one red action.

The front page (dark carbon field, WebGL tatreez star, archival photograph dive) is an approved, separate register and is not governed by these shop rules beyond the shared palette, type families and header. Density is calm: generous gutters, a two-column grid on desktop, a single 560px column on phones.

Confirmed rejections: themed costume layouts over the whole page (poster wall, archive record card, Jaffa crate label all read as costume), the flat generic PDP, bold uppercase tracked Plex buttons, X stitches, mercury or dripping effects.

**Key Characteristics:**
- Archive-ivory wall texture (fractal-noise lime-wash over brush drag) as the shop and bag-sheet ground.
- Three Arab accents, and only three: arch niche, khatam star, keffiyeh band.
- Oxblood reserved for the one action, the star, focus rings and links.
- Libre Baskerville for names, prices and button labels; IBM Plex Sans sentence case for everything else.
- 12px radii, 1.5px hairlines, soft long offset shadows that read as light, never as graphic outlines.

## Colors

Warm, low-chroma ground and ink with a single deep red doing all the signalling.

### Primary
- **Oxblood** (`oxblood`): Add to bag and Checkout fill, the khatam star fill, focus outlines, inline links, the bag count badge, selection highlight, the niche's fine arch lines, the strikethrough on sold-out chips.
- **Deep Oxblood** (`oxblood-deep`): hover for the primary action and links; sold-out tab text and warning status.
- **Ember** (`ember`): oxblood lifted for legibility on the carbon front page only (counter, hero buy disc, progress bar). Not used on the ivory shop.

### Neutral
- **Carbon** (`carbon`): ink on ivory, selected size chip fill, front-page field, footer, toast, secondary button.
- **Soft Carbon** (`carbon-soft`): secondary text (blurb, price notes, facts, specs, unselected side buttons).
- **Archive Ivory** (`archive-ivory`): the wall base, the star's four-point heart, text on carbon.
- **Sand** (`sand`): thumbnail wells behind product cut-outs; bag line images use the same value.
- **Khatam Ochre** (`khatam-ochre`) and **Recess Tan** (`recess-tan`): niche-only materials, the inlay band ground and the top of the recess gradient (into #ddcfb2 and #e5d9c0). Do not use outside the niche.
- **Hairline** (`hairline`): 1.5px control borders and 1px fold dividers; hover raises it to carbon at 50%.
- **Muted Stone** / **Faint Stone**: front-page secondary text and placeholders.

### Named Rules
**The One Red Action Rule.** Oxblood fill belongs to exactly one button per view: Add to bag in the shop, Checkout in the bag sheet. Every other button is carbon, outlined or ghost; a red hover on the secondary Send button is the only exception.

**The Thread Palette Rule.** Star and tatreez colours on the front page are documented southern-Palestine thread colours; never reduce them to red/white or red/black.

## Typography

**Display Font:** Libre Baskerville (with Georgia, serif)
**Body Font:** IBM Plex Sans Variable (with IBM Plex Sans, system-ui)
**Label/Mono Font:** IBM Plex Mono, front page only

**Character:** A bookish transitional serif carries what a buyer reads as "the thing and its price"; a neutral grotesque carries controls and facts without shouting.

### Hierarchy
- **Display** (400, clamp(32px, 3.2vw, 46px), 1.12, -0.015em): product name, balanced wrap.
- **Headline** (400, 26px, tabular): price; the bag sheet title uses the same size.
- **Title** (400, 18-20px): primary button label, product tab names (20px, 18px under 520px), bag subtotal (19px).
- **Body** (400, 16px, 1.6, max 46ch): blurb; facts and specs at 15px/1.5.
- **Label** (500-600, 14-15.5px, sentence case): size chips, legend, fold summaries, side buttons, form labels (13px/600).

### Named Rules
**The Serif Speaks Money Rule.** Names, prices and button labels are set in Libre Baskerville at weight 400; never bold the serif.

**The Sentence Case Rule.** Shop controls are sentence case Plex with no letter-spacing. No uppercase tracked button text.

## Layout

Desktop: a centred grid (max 1240px) of a fluid gallery column and a 340-440px info column, column gap clamp(32px, 6vw, 104px); the tabs sit above the info column and the gallery spans both rows, sticky at 96px from the top. The niche is 5:6, capped at min(72svh, 720px) tall. Shop top padding clamp(104px, 14vh, 140px) clears the fixed header.

At 900px and below: single column, max 560px, order tabs, niche (78% wide, max 400px), info. At 520px: tighter tabs (50px thumbs), 6px chip gaps, footer stacks.

Rhythm is small and consistent: 8-10px between sibling controls, 14-18px between related blocks, 24-30px between groups. Side gutter is the `gutter` clamp everywhere, including the full-bleed keffiyeh band which cancels it with negative margins.

## Elevation & Depth

Hybrid: mostly tonal (translucent white fills on the ivory wall), with soft, long, negatively spread offset shadows that read as light falling on objects. No hard offset shadows.

### Shadow Vocabulary
- **Chosen lift** (`box-shadow: 0 12px 26px -18px rgb(60 45 30 / .55)`): the selected product tab.
- **Action glow** (`box-shadow: 0 14px 26px -16px rgb(122 24 22 / .8)`, hover `0 18px 30px -16px rgb(122 24 22 / .9)`): the oxblood action.
- **Garment drop** (`filter: drop-shadow(0 18px 16px rgb(70 50 25 / .3))`; hat `0 22px 22px rgb(60 45 30 / .3)`): product cut-outs inside the niche.
- **Sheet** (`box-shadow: -30px 0 60px -20px rgb(0 0 0 / .45)`) over a carbon 55% backdrop with 2px blur.
- **Toast** (`box-shadow: 0 18px 40px -10px rgb(0 0 0 / .5)`).

### Named Rules
**The Warm Shadow Rule.** Shadows on ivory are tinted brown or oxblood, never neutral black, and always blurred wider than their offset.

## Shapes

Gently rounded controls (12px) with 1.5px hairline borders; tabs slightly rounder (14px), fields 10px, thumbnails 8-10px, status chips and header pills fully round. Fold arrows are 1.6px chevrons drawn with borders. The one non-rectangular silhouette is the two-centred pointed arch of the niche; the one recurring glyph is the eight-point star.

## Components

### Buttons
Calm, full-width, serif-labelled.
- **Shape:** gently curved (12px).
- **Primary:** oxblood fill, white Libre Baskerville 18px label left, tabular price right, 58px tall, 22px side padding, action glow shadow.
- **Hover / Focus:** deep oxblood with a deeper glow; pressed nudges down 1px and scales to .995; focus is a 2.5px carbon outline offset 3px.
- **Sold out:** transparent with an inset 1.5px hairline, soft carbon text reading "Sold out", not-allowed cursor.
- **Secondary:** carbon fill, ivory serif 16px label, 46px tall (international Send).
- **Ghost:** text links in oxblood 600 with 3px underline offset; Remove is a 13px underlined soft-carbon link.

### Chips (size cells)
- **Style:** 50px tall, five-up grid, 1.5px carbon-30% border, white-30% fill, Plex 15.5px/500.
- **State:** selected fills carbon with ivory text; hover borders carbon; focus 2.5px oxblood outline. One-size products show a single pre-selected full-width chip.
- **Sold out:** dashed border, transparent, soft carbon text struck through in oxblood (1.5px, 75%). If every size is gone, the legend status reads "Sold out" in deep oxblood.

### Product tabs
Two equal tabs, each a 60px sand well with the cut-out, serif name and Plex price. Selected: carbon border, white-62% fill, chosen-lift shadow, and an 18px oxblood khatam star with ivory four-point heart in the top-right corner, scaling in from .4 and -45deg. A sold-out product's price line reads "Sold out" in deep oxblood 500.

### Cards / Containers
- **Bag sheet:** right-side dialog, max 440px, on the ivory wall texture; serif 26px title, 1px carbon-14% dividers, 72px sand line images at 12px radius, 10px-radius quantity stepper.
- **Folds:** native details with 1px hairline rules, 15px/600 summaries turning oxblood on hover, rotating chevron.

### Inputs / Fields
- **Style:** 1.5px carbon-35% border, white-50% fill, 10px radius, 11px 13px padding, Plex 15px, oxblood caret.
- **Focus:** 2px oxblood outline offset 1px.

### Navigation
The fixed header carries the logo, a home pill and the Bag pill (40px, 1.5px carbon border, ivory 92% with 6px blur, oxblood count badge). The footer is carbon with the ivory wordmark and 13px drop links underlined on hover and current page.

### Pointed-arch niche (signature)
A 500x600 SVG: a two-centred pointed arch whose outer band is filled with a 25px khatam star-and-cross inlay (ivory eight-point stars outlined in deep oxblood at 70%, oxblood-tinted octagon centres, on khatam ochre), edged by a 1.6px oxblood line; then a thin ivory fillet with a 1.2px oxblood line, a tan reveal, a recess gradient with a blurred inner shadow along the arch, and a plinth at the base with a white highlight edge. A blurred brown silhouette offset 16px grounds the whole niche on the wall. The garment stands on the plinth, drag-rotatable in 3D with Front/Back side buttons below.

### Khatam star (signature)
Two squares, one turned 45deg, in oxblood, with a four-point ivory heart. Used at 18px on the chosen tab and 15px as the bullet for facts and pre-order lines. It marks choice and key facts; it is not decoration.

### Keffiyeh band (signature)
A 70px full-bleed repeating 24px tile in carbon on ivory at 88% opacity: heavy edge stripes, thin rules, a row of alternating olive leaves, and a fishnet lattice. It closes the shop directly above the footer.

## Do's and Don'ts

### Do:
- **Do** keep the Arab accents to the niche, the khatam star and the keffiyeh band; add new ones only where a store would spend an accent.
- **Do** keep exactly one oxblood-filled action per view (Add to bag, Checkout).
- **Do** set names, prices and button labels in Libre Baskerville 400; controls and body in Plex Sans sentence case.
- **Do** use 12px radii and 1.5px hairline borders on controls.
- **Do** show sold-out states three ways: dashed struck-through chip, outlined muted button, tab price reading "Sold out".
- **Do** tint shadows warm and spread them negative so they read as light.

### Don't:
- **Don't** theme the whole page as a costume (poster wall, archive record card, Jaffa crate label).
- **Don't** use bold uppercase letter-spaced IBM Plex Sans on buttons or controls.
- **Don't** add Arabic lettering until the owner confirms spelling with a native speaker.
- **Don't** use X stitches, mercury or dripping effects.
- **Don't** reduce star or tatreez colours to red/white or red/black.
- **Don't** use the niche materials (khatam ochre, recess tan) outside the niche.

## Open questions

- The fixed header pills (Bag, home) are uppercase tracked Plex 600 and predate the shop direction; they are shared with the approved front page. Whether they move to sentence case is undecided; do not copy them as a pattern.
