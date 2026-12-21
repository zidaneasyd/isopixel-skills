/**
 * scripts/iso-tile-boundaries.js
 * Aturan standar batas antar jenis tile isometrik pixel-art (grass, dry, soil, water, sand).
 * Seluruh warna diturunkan langsung dari THEME tanpa warna hardcoded.
 */

import { fbmNoise, hash2D } from "./noise-and-dither.js";

/**
 * Menggelapkan warna dasar dan sedikit mendinginkannya ke arah warna air
 * untuk menciptakan efek basah (wet tint) tanpa mencampur warna tanah ke grass.
 */
export function wetTintRgb(baseRgb, darken, waterRgb, waterMix) {
  const r = Math.round((baseRgb[0] * (1 - waterMix) + waterRgb[0] * waterMix) * darken);
  const g = Math.round((baseRgb[1] * (1 - waterMix) + waterRgb[1] * waterMix) * darken);
  const b = Math.round((baseRgb[2] * (1 - waterMix) + waterRgb[2] * waterMix) * darken);
  return [
    Math.max(0, Math.min(255, r)),
    Math.max(0, Math.min(255, g)),
    Math.max(0, Math.min(255, b))
  ];
}

/**
 * Batas air:
 * - Berbatasan dengan sand: 3 lapis riak buih/dangkal organik yang melengkung mengikuti tepi pasir.
 * - Berbatasan dengan grass/soil: pita dangkal tipis dengan bintik buih halus.
 */
export function sampleCalmWaterBoundary(theme, x, y, bayer, f) {
  const w = theme.water;
  const waterField = f.waterF;
  const sandDist = -f.sandF;
  const nearSand = sandDist >= 0 && sandDist < 0.22;
  const n = fbmNoise(x, y * 1.25, 58, 3, 19, 83);
  const rippleWarp = (fbmNoise(x * 0.9, y * 1.45, 22, 2, 311, 617) - 0.5) * 0.022;
  const speck = hash2D(x * 13 + 7, y * 17 + 11);
  const edgeNoise = hash2D(x * 19 + 5, y * 23 + 11);

  if (nearSand) {
    const d = Math.min(waterField, sandDist) + rippleWarp;
    if (d < 0.018) return edgeNoise > 0.36 ? w.foam : w.shallow;
    if (Math.abs(d - 0.052) < 0.009) {
      if (edgeNoise > 0.34 && n > 0.28) return w.foam;
      return w.shallow;
    }
    if (Math.abs(d - 0.098) < 0.009) {
      if (edgeNoise > 0.62 && n > 0.38) return w.foam;
      return w.shallow;
    }
    if (Math.abs(d - 0.148) < 0.008 && edgeNoise > 0.45 && n > 0.42) return w.light;
    if (d < 0.072) return (bayer > 0.42 || n > 0.45) ? w.shallow : w.light;
    if (d < 0.125 && (n + (bayer - 0.5) * 0.18 > 0.46)) return w.shallow;
  } else {
    const d = waterField + rippleWarp * 0.65;
    if (d < 0.022) return edgeNoise > 0.56 ? w.foam : w.shallow;
    if (d < 0.052 && (bayer > 0.35 || n > 0.44)) return w.shallow;
    if (d < 0.095 && n + (bayer - 0.5) * 0.16 > 0.50) return w.light;
  }

  if (speck > 0.986 && n > 0.46) return w.foam;
  const v = n * 0.72 + (bayer - 0.5) * 0.16;
  if (v > 0.68) return w.shallow;
  if (v > 0.52) return w.light;
  if (v > 0.34) return w.mid;
  if (v > 0.18) return w.deep;
  return w.abyss;
}

/**
 * Mengembalikan warna piksel batas untuk tile sand, soil, dry, atau grass.
 */
export function sampleBoundaryAwareRgb(theme, x, y, bayer, f, samplers) {
  const { sampleSandRgb, sampleSoilRgb, sampleDryRgb, sampleGrassRgb } = samplers;
  let k = "grass";
  if (f.sandF > 0) k = "sand";
  else if (f.waterF > 0) k = "water";
  else if (f.soilF > 0) k = "soil";
  else if (f.dryF > 0) k = "dry";

  if (k === "water") return sampleCalmWaterBoundary(theme, x, y, bayer, f);

  if (k === "sand") {
    const swashWarp = (fbmNoise(x * 0.9, y * 1.45, 22, 2, 311, 617) - 0.5) * 0.014;
    const wf = f.waterF + swashWarp;
    if (wf > -0.012 && f.sandF < 0.06) {
      const wetSandDeep = wetTintRgb(theme.sand.shade, 0.84, theme.water.deep, 0.08);
      return hash2D(x * 11 + 3, y * 17 + 5) > 0.32 ? wetSandDeep : theme.sand.shade;
    }
    if (wf > -0.032 && f.sandF < 0.07) {
      return (bayer > 0.42 || hash2D(x * 13 + 7, y * 19 + 3) > 0.45) ? theme.sand.shade : theme.sand.warm;
    }
    if (f.sandF < 0.032) {
      const r = hash2D(x * 23 + 11, y * 41 + 17);
      if (r > 0.68) return theme.sand.warm;
      if (r < 0.22) return f.dryF > -0.08 ? theme.dryGrass.mid : f.soilF > -0.08 ? theme.patch.mid : theme.ground.olive;
    }
    return sampleSandRgb(x, y, bayer);
  }

  if (k === "soil") {
    if (f.waterF > -0.028) {
      const wetSoilDeep = wetTintRgb(theme.patch.rim, 0.68, theme.water.deep, 0.16);
      return hash2D(x * 13 + 5, y * 19 + 9) > 0.32 ? wetSoilDeep : theme.patch.rim;
    }
    if (f.waterF > -0.068) {
      const wetSoilMid = wetTintRgb(theme.patch.deep, 0.78, theme.water.deep, 0.10);
      return (bayer > 0.36 || hash2D(x * 17 + 3, y * 23 + 7) > 0.45) ? wetSoilMid : theme.patch.deep;
    }
    if (f.soilF < 0.045) {
      return hash2D(x * 7 + 3, y * 13 + 5) > 0.35 ? theme.patch.rim : theme.patch.deep;
    }
    const rgb = sampleSoilRgb(x, y, bayer);
    if (f.soilF < 0.14 && bayer > 0.55) return theme.patch.dark;
    return rgb;
  }

  if (k === "dry") {
    if (f.dryF < 0.042 && hash2D(x * 29 + 7, y * 37 + 13) > 0.56) return theme.ground.olive;
    return sampleDryRgb(x, y, bayer);
  }

  // Grass: selalu grass basah saat berbatasan dengan air (bukan warna tanah!)
  if (f.waterF > -0.026) {
    const wetGrassDeep = wetTintRgb(theme.ground.shade, 0.72, theme.water.deep, 0.18);
    const wetGrassMid  = wetTintRgb(theme.ground.shade, 0.85, theme.water.deep, 0.10);
    return hash2D(x * 17 + 3, y * 19 + 7) > 0.34 ? wetGrassDeep : wetGrassMid;
  }
  if (f.waterF > -0.064) {
    const wetGrassMid = wetTintRgb(theme.ground.shade, 0.86, theme.water.deep, 0.10);
    return (bayer > 0.40 || hash2D(x * 19 + 5, y * 23 + 11) > 0.48) ? wetGrassMid : theme.ground.shade;
  }
  if (f.soilF <= 0 && f.soilF > -0.055 && hash2D(x * 29 + 7, y * 47 + 19) > 0.78) return theme.patch.dark;
  if (f.sandF <= 0 && f.sandF > -0.036 && hash2D(x * 23 + 13, y * 31 + 19) > 0.72) return theme.sand.warm;
  return sampleGrassRgb(x, y, bayer);
}
