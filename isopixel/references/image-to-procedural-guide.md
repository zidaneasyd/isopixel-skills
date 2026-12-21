# Reference Image → Accurate Procedural Pixel-Art Object Guide

Use this workflow whenever converting a photo or illustration into a **pure procedural** pixel-art object (no static RLE sprite) inside `objects/*.js`.

## 1. Deconstruct Silhouette & Anatomy
- Identify primary structural layers **back → front** (e.g., back foliage shadow → trunk/roots → inner crownshaft/branches → mid foliage → top sunlit crown → fruit/hero foreground details).
- Record exact target proportions relative to existing scene objects (`128×64` tile grid).
- Define **seed-driven parameters**: `seed`, `scale`, lean/sway, branch/frond count, tip droop, and flip direction.

## 2. Extract Harmonized Theme-Bound Color Ramps
- Store every RGB inside `THEME.<object>` (never hardcode RGB inside drawing functions):
  - Foliage (`H`, `B`, `M`, `D`, `S`, optionally `T`, `U`): highlight → mid → deep shadow derived strictly from the leaf base hue (never mismatched blue-teal).
  - Trunk / bark (`k`, `b`, `d`, `e`): sunlit left → mid → dark rings/grooves.
  - Accent details (e.g., dry fibers `w, f, z`; coconuts `y, n, c`).
- Avoid brown/tan fringe pixels along green leaf silhouettes.
- Provide matching colors in the native `THEME` object.

## 3. Build Layered Procedural Drawing Code
- Disable smoothing (`imageSmoothingEnabled = false`) and draw integer 1×1 pixels (`Math.round`).
- **Trunk & roots**: parametric centerlines, concave root flare + organic root toes/moss flecks, vertical bark furrows (teak) or horizontal rings (coconut palm).
- **Foliage**:
  - **Tiered broad-leaf trees (`teak-tree.js`)**: scalloped multi-lobe rosettes across 5 passes with air gaps and front-overlapping upper clusters.
  - **Pinnate palms (`coconut-palm.js`)**: **straight-then-curved** frond spines (`u <= 0.52` straight, gentle bend only at outer tip `u > 0.52`), individual leaflets spaced **`1.0 px`** with alternating blade contrast (`+0.22 / -0.18`) and crisp dark tips so every blade stays visible while dense.

## 4. Visual Verification Loop
1. Prototype the exact math in Python (`PIL`) rendering **3 seeds** over target ground mid RGB (e.g. `[122, 152, 92]`) at `3×` nearest-neighbor zoom.
2. Visually inspect silhouettes, leaflet separation, root grounding, and shadow color fidelity.
3. Port verified math to `objects/*.js`, re-export in `scripts/iso-object-factory.js`, validate ES modules with `node --input-type=module --check`, and update the native `THEME` object.
