/**
 * iso-ground-builder.js
 * Pembentukan geometri belah ketupat isometrik, tekstur ground (rumput),
 * patch sekunder organik (tanah + rim transition), dan sisi elevasi vertikal.
 *
 * CATATAN ARSITEKTUR:
 * Buffer yang dihasilkan hanya berisi permukaan tanah dan dinding sisi.
 * Tidak boleh ada objek/prop yang digambar langsung ke buffer ini.
 */

import { getBayerThreshold, hash2D, smoothNoise, fbmNoise, toRgb } from "./noise-and-dither.js";

/**
 * Menghitung seluruh konstanta geometri dari ukuran dunia, tile, dan grid.
 */
export function createIsoGeometry({
  worldW = 1280,
  worldH = 640,
  tileW = 128,
  tileH = 64,
  cols = 5,
  rows = 5,
  sideHeight = 8
} = {}) {
  const halfTW = tileW / 2;
  const halfTH = tileH / 2;
  const halfW = cols * halfTW;
  const halfH = rows * halfTH;
  const cx = Math.floor(worldW / 2);
  const midY = Math.floor(worldH / 2);

  return {
    worldW,
    worldH,
    tileW,
    tileH,
    halfTW,
    halfTH,
    cols,
    rows,
    sideHeight,
    halfW,
    halfH,
    cx,
    midY,
    topY: midY - halfH,
    botY: midY + halfH,
    leftX: cx - halfW,
    rightX: cx + halfW
  };
}

/**
 * Cek apakah piksel (px, py) berada di dalam permukaan belah ketupat utama.
 */
export function insideTopDiamond(geom, px, py) {
  const dx = Math.abs(px + 0.5 - geom.cx) / geom.halfW;
  const dy = Math.abs(py + 0.5 - geom.midY) / geom.halfH;
  return dx + dy <= 1.0;
}

/**
 * Konversi koordinat dunia -> indeks petak (tx, ty), atau null jika di luar grid.
 */
export function screenToIsoTile(geom, px, py) {
  const dx = px - geom.cx;
  const dy = py - geom.topY;
  const tx = Math.floor((dx / geom.halfTW + dy / geom.halfTH) / 2);
  const ty = Math.floor((dy / geom.halfTH - dx / geom.halfTW) / 2);
  if (tx < 0 || tx >= geom.cols || ty < 0 || ty >= geom.rows) return null;
  return { tx, ty };
}

/**
 * Konversi indeks petak (tx, ty) -> titik sudut paling atas dari diamond petak.
 */
export function isoTileToScreenTop(geom, tx, ty) {
  return {
    x: geom.cx + (tx - ty) * geom.halfTW,
    y: geom.topY + (tx + ty) * geom.halfTH
  };
}

/**
 * Menghitung field jarak organik untuk patch sekunder (mis. tanah cokelat).
 * Nilai > 0 berarti di dalam patch; mendekati 0 berarti tepian/rim.
 */
export function getPatchFieldValue(geom, px, py, patchCfg) {
  if (!patchCfg || !insideTopDiamond(geom, px, py)) return -999;

  const rx = px + 0.5 - patchCfg.centerX;
  const ry = py + 0.5 - patchCfg.centerY;

  // Shear isometrik agar bentuk oval patch mengikuti perspektif grid
  const isoShearX = rx - ry * 0.48;
  const isoShearY = ry + rx * 0.14;
  const normDist = Math.hypot(isoShearX / patchCfg.radiusX, isoShearY / patchCfg.radiusY);

  // Domain warping dua skala agar tepian organik tidak bulat kaku
  const warpA = fbmNoise(px, py, 36, 3, patchCfg.seedA ?? 191, 313);
  const warpB = fbmNoise(px, py, 15, 2, patchCfg.seedB ?? 577, 733);
  const organicOffset = (warpA - 0.5) * 0.52 + (warpB - 0.5) * 0.22;

  // Dorong mundur jika terlalu dekat dengan batas luar terrain
  const edgeDx = Math.abs(px + 0.5 - geom.cx) / geom.halfW;
  const edgeDy = Math.abs(py + 0.5 - geom.midY) / geom.halfH;
  const outerMargin = 1.0 - (edgeDx + edgeDy);
  const borderPush = outerMargin < 0.055 ? (0.055 - outerMargin) * 16 : 0;

  return 1.0 - (normDist + organicOffset + borderPush);
}

/**
 * Memilih warna piksel untuk permukaan ground utama (rumput / lumut / dll).
 */
function samplePrimaryGroundRgb(theme, x, y, bayer) {
  const nLarge = smoothNoise(x, y, 48);
  const nMed = smoothNoise(x + 100, y + 50, 20);
  const nFine = hash2D(x, y);
  const dithered = (nLarge * 0.60 + nMed * 0.27 + nFine * 0.13) + (bayer - 0.5) * 0.10;

  if (dithered > 0.65) return theme.ground.light;
  if (dithered > 0.45) return theme.ground.mid;
  if (dithered > 0.28) return theme.ground.olive;
  return theme.ground.shade;
}

/**
 * Memilih warna piksel untuk patch sekunder (tanah).
 */
function samplePatchRgb(theme, fieldVal, x, y, bayer) {
  if (fieldVal < 0.045) {
    return hash2D(x * 7 + 3, y * 13 + 5) > 0.35 ? theme.patch.rim : theme.patch.deep;
  }
  const nMacro = fbmNoise(x, y, 28, 3, 71, 137);
  const nMicro = hash2D(x + 419, y + 823);
  const edgeDarken = fieldVal < 0.14 ? -0.10 : 0;
  const tone = nMacro * 0.64 + nMicro * 0.22 + (bayer - 0.5) * 0.14 + edgeDarken;

  if (tone > 0.65) return theme.patch.light;
  if (tone > 0.46) return theme.patch.mid;
  if (tone > 0.28) return theme.patch.dark;
  return theme.patch.deep;
}

/**
 * Merender offscreen canvas terrainBuffer (permukaan + patch + sisi elevasi).
 * Mengembalikan elemen <canvas> yang siap dikomposit sebelum objectLayer.
 */
export function buildTerrainBuffer(geom, theme, patches = [], tileMap = null) {
  const buffer = document.createElement("canvas");
  buffer.width = geom.worldW;
  buffer.height = geom.worldH;
  const bctx = buffer.getContext("2d");
  bctx.imageSmoothingEnabled = false;

  const img = bctx.createImageData(geom.worldW, geom.worldH);
  const data = img.data;

  const maxPatchVal = (x, y) => {
    let best = -999;
    for (let i = 0; i < patches.length; i++) {
      const v = getPatchFieldValue(geom, x, y, patches[i]);
      if (v > best) best = v;
    }
    return best;
  };

  for (let y = 0; y < geom.worldH; y++) {
    for (let x = 0; x < geom.worldW; x++) {
      const bayer = getBayerThreshold(x, y);
      let rgb = null;

      if (insideTopDiamond(geom, x, y) && tileMap) {
        // Mode tile: soil / dry grass / grass dari peta tile + batas organik
        const surf = surfaceAt(geom, x, y, tileMap, patches[0]);
        if (surf === "soil") rgb = samplePatchRgb(theme, getPatchFieldValue(geom, x, y, patches[0]), x, y, bayer);
        else if (surf === "dry") rgb = sampleDryGrassRgb(theme, x, y, bayer);
        else rgb = samplePrimaryGroundRgb(theme, x, y, bayer);
      } else if (insideTopDiamond(geom, x, y)) {
        const fv = maxPatchVal(x, y);
        rgb = fv > 0
          ? samplePatchRgb(theme, fv, x, y, bayer)
          : samplePrimaryGroundRgb(theme, x, y, bayer);
      } else if (x >= geom.leftX && x < geom.cx) {
        // Sisi kiri (lebih terang karena arah cahaya dari kiri atas)
        const t = (x + 0.5 - geom.leftX) / geom.halfW;
        const topEdgeY = Math.floor(geom.midY + t * geom.halfH);
        const botEdgeY = topEdgeY + geom.sideHeight;
        if (y >= topEdgeY && y < botEdgeY) {
          if (y === botEdgeY - 1) {
            rgb = theme.sideLeft.rim;
          } else {
            const vFactor = (y - topEdgeY) / geom.sideHeight;
            const grain = hash2D(x + 300, y + 120) + (bayer - 0.5) * 0.18 - vFactor * 0.16;
            rgb = grain > 0.50 ? theme.sideLeft.light : theme.sideLeft.dark;
          }
        }
      } else if (x >= geom.cx && x < geom.rightX) {
        // Sisi kanan (lebih gelap untuk kontras volume 3D)
        const t = (x + 0.5 - geom.cx) / geom.halfW;
        const topEdgeY = Math.floor(geom.botY - t * geom.halfH);
        const botEdgeY = topEdgeY + geom.sideHeight;
        if (y >= topEdgeY && y < botEdgeY) {
          if (y === botEdgeY - 1) {
            rgb = theme.sideRight.rim;
          } else {
            const vFactor = (y - topEdgeY) / geom.sideHeight;
            const grain = hash2D(x + 600, y + 240) + (bayer - 0.5) * 0.18 - vFactor * 0.16;
            rgb = grain > 0.52 ? theme.sideRight.light : theme.sideRight.dark;
          }
        }
      }

      if (rgb) {
        const idx = (y * geom.worldW + x) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }
  }

  bctx.putImageData(img, 0, 0);

  // Detail bintik transisi organik di sepanjang tepi setiap patch
  patches.forEach((p) => {
    for (let y = p.centerY - p.radiusY - 24; y <= p.centerY + p.radiusY + 24; y++) {
      for (let x = p.centerX - p.radiusX - 32; x <= p.centerX + p.radiusX + 32; x++) {
        const fv = getPatchFieldValue(geom, x, y, p);
        if (fv > 0 && fv < 0.08) {
          const r = hash2D(x * 23 + 11, y * 41 + 17);
          if (r > 0.72) {
            bctx.fillStyle = toRgb(theme.patch.rim);
            bctx.fillRect(x, y, 1, 1);
          } else if (r < 0.12) {
            bctx.fillStyle = toRgb(theme.patch.light);
            bctx.fillRect(x, y, 1, 1);
          }
        } else if (fv <= 0 && fv > -0.055 && insideTopDiamond(geom, x, y)) {
          if (hash2D(x * 29 + 7, y * 47 + 19) > 0.78) {
            bctx.fillStyle = toRgb(theme.patch.dark);
            bctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }
  });

  return buffer;
}

// =========================================================
// TILE TYPES (v2): grass, dry grass, soil; batas organik, bukan kotak lurus
// =========================================================

/**
 * Menggeser koordinat dengan noise halus sebelum menentukan tipe tile,
 * sehingga batas antar tile tidak berupa garis lurus.
 */
export function warpXY(px, py, amp = 14) {
  const wx = px + (smoothNoise(px, py, 26) - 0.5) * amp;
  const wy = py + (smoothNoise(px + 200, py + 90, 26) - 0.5) * amp;
  return [wx, wy];
}

/**
 * Tipe tile dasar ('g' = grass, 'd' = dry grass) dari peta tile.
 * tileMap: array string, baris = ty, kolom = tx. Contoh: ["ggggg", "gggdd", ...]
 */
export function baseTileAt(geom, px, py, tileMap) {
  const [wx, wy] = warpXY(px, py);
  const dx = wx + 0.5 - geom.cx;
  const dy = wy + 0.5 - geom.topY;
  const tx = Math.floor((dx / geom.halfTW + dy / geom.halfTH) / 2);
  const ty = Math.floor((dy / geom.halfTH - dx / geom.halfTW) / 2);
  if (tx < 0 || tx >= geom.cols || ty < 0 || ty >= geom.rows) return "g";
  return tileMap[ty][tx];
}

/**
 * Jenis permukaan final: 'soil' | 'dry' | 'grass' | null (di luar plane).
 * Batas grass/dry grass diberi dithering berbintik (bukan garis tegas).
 */
export function surfaceAt(geom, px, py, tileMap, soilCfg) {
  if (!insideTopDiamond(geom, px, py)) return null;
  if (getPatchFieldValue(geom, px, py, soilCfg) > 0) return "soil";
  const base = baseTileAt(geom, px, py, tileMap);
  const E = 3;
  const neighbors = [
    baseTileAt(geom, px - E, py, tileMap), baseTileAt(geom, px + E, py, tileMap),
    baseTileAt(geom, px, py - E, tileMap), baseTileAt(geom, px, py + E, tileMap)
  ];
  const other = neighbors.find((n) => n !== base);
  if (other && hash2D(px * 7 + 13, py * 11 + 5) > 0.55) {
    return other === "d" ? "dry" : "grass";
  }
  return base === "d" ? "dry" : "grass";
}

/** Warna dry grass: noise + serat horizontal, palet theme.dryGrass (bukan turunan grass). */
export function sampleDryGrassRgb(theme, px, py, bayer) {
  const n1 = smoothNoise(px + 311, py + 157, 22);
  const n2 = hash2D(px * 3 + 17, py * 5 + 9);
  const streak = smoothNoise(px * 0.35 + py * 0.9, py * 0.2, 9);
  const v = n1 * 0.55 + streak * 0.25 + n2 * 0.20 + (bayer - 0.5) * 0.12;
  if (v > 0.72) return theme.dryGrass.straw;
  if (v > 0.55) return theme.dryGrass.light;
  if (v > 0.40) return theme.dryGrass.mid;
  if (v > 0.25) return theme.dryGrass.olive;
  return theme.dryGrass.shade;
}

// =========================================================
// WATER TILE (v4): danau tenang, refleksi putih alami & garis tepian lembut
// =========================================================

export function shoreField(geom, px, py) {
  const nx = (px - geom.cx) / geom.halfW;
  const ny = (py - geom.midY) / geom.halfH;
  const gentleCurve = Math.sin(ny * 2.15 + 0.5) * 0.14 + Math.sin(nx * 1.4 - 0.3) * 0.05;
  const softWarp = (smoothNoise(px, py, 96) - 0.5) * 0.11;
  return -(nx * 0.92 + ny * 0.36) + gentleCurve + softWarp;
}

export function sampleWaterRgb(theme, x, y, fieldVal, bayer) {
  const distFromShore = Math.max(0, -fieldVal);
  if (distFromShore < 0.015 && hash2D(x * 7 + 13, y * 11 + 5) > 0.72) {
    return theme.water.foam;
  }
  const nDepth = fbmNoise(x, y * 1.45, 72, 3, 29, 71);
  const nCloud = fbmNoise(x * 0.9, y * 1.4, 88, 3, 147, 293);
  const nFine = hash2D(x + 211, y + 389);
  const shallowBoost = Math.max(0, 0.14 - distFromShore) * 1.8;

  const clusterMask = fbmNoise(x * 0.8, y * 1.6, 52, 2, 311, 89);
  if (clusterMask > 0.56) {
    const dashNoise = smoothNoise(x * 0.28 + nCloud * 6.0, y * 2.1, 6.0);
    const micro = hash2D(x * 3 + 17, y * 19 + 41);
    if (dashNoise > 0.79 && micro > 0.58) return theme.water.foam;
    if (dashNoise > 0.74 && micro > 0.86) return theme.water.shallow;
  }

  const v = nDepth * 0.58 + nCloud * 0.20 + nFine * 0.08 + shallowBoost + (bayer - 0.5) * 0.11;
  if (v > 0.70) return theme.water.shallow;
  if (v > 0.54) return theme.water.light;
  if (v > 0.39) return theme.water.mid;
  if (v > 0.25) return theme.water.deep;
  return theme.water.abyss;
}
