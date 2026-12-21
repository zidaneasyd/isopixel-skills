/**
 * scripts/iso-object-factory.js
 * Orkestrator layer objek (dipertahankan untuk helper bersama: SHADOW_KEYS,
 * rng/rInt, drawConnectedShadow, renderObjectToSprite, buildObjectLayer).
 * Definisi masing-masing objek disimpan terpisah di folder ../objects/.
 */
import { toRgb, samplePointInTile, getIsoDepth } from "./noise-and-dither.js";
import { insideTopDiamond } from "./iso-ground-builder.js";

import { drawBush } from "../objects/bush.js";
import { drawRock } from "../objects/rock.js";
import { drawReed } from "../objects/reed.js";
import { drawSedge, generateSedge } from "../objects/sedge.js";
import { generateGrassTufts } from "../objects/grass-tufts.js";
import { drawDryTwig, plotPixelLine } from "../objects/dry-twig.js";
import { drawTeakTree } from "../objects/teak-tree.js";
import { drawPalmTree } from "../objects/coconut-palm.js";
import { drawPickerelweed } from "../objects/pickerelweed.js";
import { drawCattail } from "../objects/cattail.js";
import { drawSaguaroCactus, drawCandelabraCactus, drawBarrelCactus, drawAgaveRosette } from "../objects/cactus.js";
import { drawDesertVine } from "../objects/desert-vine.js";
import { drawDesertShrubTree } from "../objects/desert-tree.js";
import { drawDryDesertBush } from "../objects/dry-desert-bush.js";

export {
  drawBush,
  drawRock,
  drawReed,
  drawSedge,
  generateSedge,
  generateGrassTufts,
  drawDryTwig,
  plotPixelLine,
  drawTeakTree,
  drawPalmTree,
  drawPickerelweed,
  drawCattail,
  drawSaguaroCactus,
  drawCandelabraCactus,
  drawBarrelCactus,
  drawAgaveRosette,
  drawDesertVine,
  drawDesertShrubTree,
  drawDryDesertBush
};

/** Pemetaan kelompok bayangan per jenis permukaan (ATURAN BAYANGAN v2). */
export const SHADOW_KEYS = {
  grass: { core: "groundCore", mid: "groundMid", outer: "groundOuter" },
  dry:   { core: "dryCore",    mid: "dryMid",    outer: "dryOuter" },
  soil:  { core: "patchCore",  mid: "patchMid",  outer: "patchOuter" },
  sand:  { core: "sandCore",   mid: "sandMid",   outer: "sandOuter" }
};

export function rng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rInt = (r, n) => Math.floor(r() * n);

/** Menggambar bayangan elips menyambung yang warnanya mengikuti permukaan di bawahnya. */
export function drawConnectedShadow(ctx, geom, theme, rx, ry, spanWidth, opts = {}) {
  const {
    backRows = 3,
    frontRows = 6,
    mode = "default",
    isOnPatch = () => false,
    clipToDiamond = true,
    terrainAt = null,
    soft = false
  } = opts;

  const halfSpanX = Math.max(4, Math.round(spanWidth * 0.62));
  const totalRows = Math.max(2, backRows + frontRows);

  for (let r = 0; r < totalRows; r++) {
    const oy = r - backRows;
    const py = ry + oy;
    const vDist = oy < 0
      ? Math.abs(oy) / Math.max(1, backRows)
      : oy / Math.max(1, frontRows);

    const widthTaper = Math.sqrt(Math.max(0.10, 1 - vDist * vDist * 0.62));
    const rowHalfW = Math.max(2, Math.round(halfSpanX * widthTaper));

    for (let dx = -rowHalfW; dx <= rowHalfW; dx++) {
      const px = rx + dx;
      if (clipToDiamond && !insideTopDiamond(geom, px, py)) continue;

      const hDist = Math.abs(dx) / Math.max(1, rowHalfW);
      const radial = Math.hypot(hDist * 0.90, vDist * 0.92);

      const kind = terrainAt ? terrainAt(px, py) : (isOnPatch(px, py) ? "soil" : "grass");
      const k = SHADOW_KEYS[kind] || SHADOW_KEYS.grass;
      let shadowCol = null;
      if (mode === "reed") {
        if (radial <= 0.72) shadowCol = theme.shadow.reedDark;
        else if (radial <= 1.04) shadowCol = theme.shadow.reedDeep;
      } else if (soft) {
        if (radial <= 0.60) shadowCol = theme.shadow[k.mid];
        else if (radial <= 1.00) shadowCol = theme.shadow[k.outer];
      } else {
        if (radial <= 0.50) shadowCol = theme.shadow[k.core];
        else if (radial <= 0.80) shadowCol = theme.shadow[k.mid];
        else if (radial <= 1.04) shadowCol = theme.shadow[k.outer];
      }

      if (shadowCol) {
        ctx.fillStyle = toRgb(shadowCol);
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
}

/** Merender satu objek ke offscreen sprite mandiri (pivot di bawah-tengah). */
export function renderObjectToSprite(geom, theme, obj, spriteSize = { w: 72, h: 72 }) {
  const canvas = document.createElement("canvas");
  canvas.width = spriteSize.w;
  canvas.height = spriteSize.h;
  const sctx = canvas.getContext("2d");
  sctx.imageSmoothingEnabled = false;

  const pivotX = Math.floor(spriteSize.w / 2);
  const pivotY = spriteSize.h - 10;
  const opts = { clipToDiamond: false };

  if (obj.type === "bush") drawBush(sctx, geom, theme, pivotX, pivotY, obj.h, obj.w, obj.seed, obj.decor, opts, drawConnectedShadow);
  else if (obj.type === "rock") drawRock(sctx, geom, theme, pivotX, pivotY, obj.w, obj.h, obj.seed, opts, drawConnectedShadow);
  else if (obj.type === "reed") drawReed(sctx, geom, theme, pivotX, pivotY, obj.h, obj.seed, opts, drawConnectedShadow);
  else if (obj.type === "twig") drawDryTwig(sctx, geom, theme, pivotX, pivotY, obj.size, obj.variant, obj.seed, opts, { rng, drawShadow: drawConnectedShadow });
  else if (obj.type === "teak") drawTeakTree(sctx, geom, theme, pivotX, pivotY, obj, opts, drawConnectedShadow);
  else if (obj.type === "palm") drawPalmTree(sctx, geom, theme, pivotX, pivotY, obj, opts, drawConnectedShadow);

  return { canvas, pivotX, pivotY };
}

/** Merender seluruh objek (dan rumput opsional) ke objectLayer terpisah sesuai depth isometrik. */
export function buildObjectLayer(geom, theme, sceneObjects, { isOnPatch = () => false, getPatchValue = () => -999, includeGrass = true, terrainAt = null } = {}) {
  const layer = document.createElement("canvas");
  layer.width = geom.worldW;
  layer.height = geom.worldH;
  const octx = layer.getContext("2d");
  octx.imageSmoothingEnabled = false;

  const queue = [];

  if (includeGrass && terrainAt) {
    generateSedge(geom, theme, terrainAt).forEach((g) => {
      queue.push({
        depth: g.depth,
        draw() {
          drawSedge(octx, geom, theme, g.x, g.y, g.seed, g.surf);
        }
      });
    });
  } else if (includeGrass) {
    generateGrassTufts(geom, theme, getPatchValue).forEach((g) => {
      queue.push({
        depth: g.depth,
        draw() {
          octx.fillStyle = toRgb(g.col);
          for (let h = 1; h <= g.bladeH; h++) {
            const bendX = g.bladeH >= 6 && h > g.bladeH - 2 ? g.leanDir : 0;
            if (insideTopDiamond(geom, g.x + bendX, g.y - h)) octx.fillRect(g.x + bendX, g.y - h, 1, 1);
          }
          if (g.hasRight) {
            for (let h = 1; h <= Math.max(2, g.bladeH - 2); h++) {
              if (insideTopDiamond(geom, g.x + 2, g.y - h)) octx.fillRect(g.x + 2, g.y - h, 1, 1);
            }
          }
          if (g.hasLeft) {
            for (let h = 1; h <= Math.max(2, g.bladeH - 3); h++) {
              if (insideTopDiamond(geom, g.x - 2, g.y - h)) octx.fillRect(g.x - 2, g.y - h, 1, 1);
            }
          }
        }
      });
    });
  }

  sceneObjects.forEach((obj) => {
    const pt = samplePointInTile(geom, obj.tx, obj.ty, obj.r1, obj.r2, 0.24);
    if (!insideTopDiamond(geom, pt.x, pt.y)) return;

    queue.push({
      depth: getIsoDepth(obj.tx, obj.ty, pt.u, pt.v),
      draw() {
        const sOpts = { isOnPatch, terrainAt };
        if (obj.type === "bush") drawBush(octx, geom, theme, pt.x, pt.y, obj.h, obj.w, obj.seed, obj.decor, sOpts, drawConnectedShadow);
        else if (obj.type === "rock") drawRock(octx, geom, theme, pt.x, pt.y, obj.w, obj.h, obj.seed, sOpts, drawConnectedShadow);
        else if (obj.type === "reed") drawReed(octx, geom, theme, pt.x, pt.y, obj.h, obj.seed, sOpts, drawConnectedShadow);
        else if (obj.type === "twig") drawDryTwig(octx, geom, theme, pt.x, pt.y, obj.size, obj.variant, obj.seed, sOpts, { rng, drawShadow: drawConnectedShadow });
        else if (obj.type === "teak") drawTeakTree(octx, geom, theme, pt.x, pt.y, obj, sOpts, drawConnectedShadow);
        else if (obj.type === "palm") drawPalmTree(octx, geom, theme, pt.x, pt.y, obj, sOpts, drawConnectedShadow);
      }
    });
  });

  queue.sort((a, b) => a.depth - b.depth);
  queue.forEach((item) => item.draw());
  return layer;
}
