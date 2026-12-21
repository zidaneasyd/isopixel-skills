/**
 * tiles/sand.js
 * Tile pasir kuning keemasan (sand) dengan undulasi bukit pasir lembut,
 * butiran mikro, kilau kuarsa halus, dan bevel tepi emas.
 */
import { hash2D, smoothNoise, fbmNoise } from "../scripts/noise-and-dither.js";

export const TILE_META = { id: "sand", code: "s", label: "Sand", paletteKey: "sand", sideLeftKey: "sandSideLeft", sideRightKey: "sandSideRight", shadowKey: "sand" };

export function sampleSandRgb(geom, theme, x, y, bayer) {
  const s = theme.sand;
  const dx = Math.abs(x + 0.5 - geom.cx) / geom.halfW;
  const dy = Math.abs(y + 0.5 - geom.midY) / geom.halfH;
  const edgeDist = 1.0 - (dx + dy);

  if (edgeDist < 0.010 && hash2D(x * 5 + 3, y * 7 + 11) > 0.30) return s.light;

  const nMacro = fbmNoise(x, y * 1.35, 68, 3, 53, 127);
  const nSubtleDrift = smoothNoise(x * 0.55 + y * 0.35, y * 0.85, 28);
  const grain = hash2D(x * 3 + 19, y * 5 + 41);
  const speck = hash2D(x * 13 + 7, y * 17 + 23);

  if (speck > 0.965 && nMacro > 0.44) return s.glint;
  if (speck < 0.045) return s.shade;

  const v = nMacro * 0.52 + nSubtleDrift * 0.22 + grain * 0.16 + (bayer - 0.5) * 0.11;
  if (v > 0.72) return s.light;
  if (v > 0.54) return s.gold;
  if (v > 0.38) return s.mid;
  if (v > 0.24) return s.warm;
  return s.shade;
}
