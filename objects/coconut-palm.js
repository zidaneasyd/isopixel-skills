/**
 * objects/coconut-palm.js
 * Pohon kelapa prosedural berbasis seed (tinggi H = 232..245 px, visual ~213..222 px).
 * Pelepah lurus dulu (u <= 0.52) lalu melengkung lembut di ujung luar, dengan
 * helai daun mandiri berjarak 1.0 px, kontras selang-seling, ujung gelap, batang
 * abu-taupe bercincin (0.8x ramping), serat crownshaft, dan 4 tandan kelapa.
 * Seluruh warna dibaca dari THEME.palm (H, B, M, D, S, k, b, d, e, w, f, z, y, n, c).
 */
import { toRgb, hash2D } from "../scripts/noise-and-dither.js";

function _rng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawPalmTree(ctx, geom, theme, bx, by, options = {}, shadowOpts = {}, drawShadow = null) {
  const seed = options.seed ?? 5101;
  const scale = options.scale ?? 1.0;
  const pal = theme.palm;
  const rx = Math.round(bx);
  const ry = Math.round(by);

  const r = _rng(seed);
  const H = (232 + Math.floor(r() * 14)) * scale;
  const crownY = ry - H * 0.68;
  const lean = (r() < 0.5 ? 1 : -1) * (13.0 + r() * 8.0) * scale;
  const crownX = rx + lean;
  const trunkLen = Math.max(1, ry - crownY);

  const dot = (x, y, key) => {
    const rgb = pal[key];
    if (!rgb) return;
    ctx.fillStyle = toRgb(rgb);
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  };

  const trunkCX = (y) => {
    const t = Math.max(0, Math.min(1, (ry - y) / trunkLen));
    return rx + (crownX - rx) * Math.pow(t, 1.48) + Math.sin(t * Math.PI) * (-lean * 0.14);
  };

  if (drawShadow) {
    drawShadow(ctx, geom, theme, rx + Math.round(lean * 0.42), ry + 1, Math.round(92 * scale), {
      backRows: Math.max(3, Math.round(5 * scale)),
      frontRows: Math.max(4, Math.round(10 * scale)),
      soft: true,
      ...shadowOpts
    });
    drawShadow(ctx, geom, theme, rx, ry + 1, Math.round(20 * scale), {
      backRows: 2,
      frontRows: Math.max(2, Math.round(3 * scale)),
      ...shadowOpts
    });
  }

  const drawCoconut = (cx, cy, rad) => {
    const ri = Math.ceil(rad);
    for (let dy = -ri; dy <= ri; dy++) {
      for (let dx = -ri; dx <= ri; dx++) {
        if (Math.hypot(dx, dy) <= rad + 0.18) {
          const s = (dx * 0.55 + dy * 0.65) / Math.max(1.0, rad);
          dot(cx + dx, cy + dy, s < -0.26 ? "y" : s < 0.25 ? "n" : "c");
        }
      }
    }
  };

  const drawFrondStraightBend = (ox, oy, angDeg, length, tipDroop, leafletLen, layerMode, lseed, fanMode = "normal") => {
    const ang = (angDeg * Math.PI) / 180;
    const dx0 = Math.cos(ang), dy0 = Math.sin(ang);
    const lenS = length * scale;
    const droopS = tipDroop * scale;
    const llS = leafletLen * 1.10 * scale;
    const steps = Math.max(28, Math.round(lenS * 1.4));
    const spine = [];
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const bend = u > 0.52 ? Math.pow((u - 0.52) / 0.48, 2.05) : 0.0;
      spine.push([ox + dx0 * lenS * u, oy + dy0 * lenS * u + droopS * bend, u]);
    }

    let lastD = -10.0;
    let lIdx = 0;
    for (let s = 3; s < steps; s++) {
      const [sx, sy, u] = spine[s];
      const dist = u * lenS;
      if (dist - lastD < 1.0 * scale) continue;
      lastD = dist;
      lIdx++;

      const env = Math.sin(Math.pow(u, 0.72) * Math.PI);
      const llen = llS * (0.34 + 0.66 * env) * (0.88 + 0.24 * hash2D(lIdx, lseed));
      if (llen < 2.2) continue;

      const p1 = spine[Math.min(steps, s + 1)];
      const p0 = spine[Math.max(0, s - 1)];
      let tx = p1[0] - p0[0], ty = p1[1] - p0[1];
      const tlen = Math.max(0.01, Math.hypot(tx, ty));
      tx /= tlen; ty /= tlen;
      const outS = dx0 >= 0 ? 1.0 : -1.0;
      const jit = (hash2D(lIdx * 7, lseed) - 0.5) * 0.14;

      let strands;
      if (fanMode === "front") {
        strands = [
          [-0.62 + jit, 0.78, llen * 1.12, 1.0],
          [ 0.62 - jit, 0.78, llen * 1.12, 1.0]
        ];
      } else if (fanMode === "upright") {
        strands = [
          [-0.76 + jit, -0.34 + u * 0.62, llen * 0.90, -1.0],
          [ 0.76 - jit, -0.34 + u * 0.62, llen * 0.90,  1.0]
        ];
      } else if (fanMode === "droop") {
        strands = [
          [outS * 0.54 + tx * 0.26 + jit, 0.86, llen * 1.06, 1.0],
          [-outS * 0.34 + tx * 0.28 - jit, 0.88, llen * 0.84, -1.0]
        ];
      } else {
        strands = [
          [tx * 0.38 + outS * 0.18 + jit, 0.90, llen * 1.14, 1.0],
          [tx * 0.44 - dx0 * 0.16 - jit, -0.64 * (1.0 - u * 0.65), llen * 0.68, -1.0]
        ];
      }

      const altShift = lIdx % 2 === 0 ? 0.22 : -0.18;
      for (let [lx, ly, lCur, sgn] of strands) {
        const lm = Math.max(0.01, Math.hypot(lx, ly));
        lx /= lm; ly /= lm;
        const lsteps = Math.max(2, Math.round(lCur));
        for (let k = 1; k <= lsteps; k++) {
          const lu = k / lsteps;
          const pxF = sx + lx * k;
          const pyF = sy + ly * k + (fanMode !== "upright" ? lu * lu * 2.1 * scale : lu * lu * 1.2 * scale);
          const isTip = k === lsteps;
          let key;
          if (layerMode === "back") {
            key = isTip ? "S" : (lu * 0.65 + altShift) < 0.38 ? "D" : "S";
          } else if (layerMode === "mid") {
            const val = lu * 0.72 + altShift + (sgn > 0 ? 0.08 : -0.16);
            key = isTip ? "S" : val < 0.20 ? "B" : val < 0.56 ? "M" : val < 0.84 ? "D" : "S";
          } else {
            const val = lu * 0.68 + altShift + (sgn > 0 ? 0.06 : -0.14);
            key = isTip ? "D" : val < 0.22 ? "H" : val < 0.54 ? "B" : val < 0.80 ? "M" : "D";
          }
          dot(pxF, pyF, key);
        }
      }
    }

    for (const [sx, sy, u] of spine) {
      if (layerMode === "back") dot(sx, sy, u > 0.25 ? "D" : "S");
      else if (layerMode === "mid") dot(sx, sy, u < 0.74 ? "B" : "M");
      else {
        dot(sx, sy, u < 0.80 ? "H" : "B");
        if (u < 0.30) dot(sx, sy + 1, "B");
      }
    }
  };

  const backFronds = [
    [116, 56 + r() * 5, 10, 13, "droop"],
    [136, 60 + r() * 5, 12, 14, "droop"],
    [98,  52 + r() * 4, 9,  12, "droop"],
    [64,  56 + r() * 5, 10, 13, "droop"],
    [44,  60 + r() * 5, 12, 14, "droop"],
    [82,  52 + r() * 4, 9,  12, "droop"],
    [152, 58 + r() * 5, 14, 14, "droop"],
    [28,  58 + r() * 5, 14, 14, "droop"]
  ];
  backFronds.forEach(([a, ln, dr, ll, fm], idx) => {
    drawFrondStraightBend(crownX, crownY + 2 * scale, a + (r() - 0.5) * 5, ln, dr, ll, "back", seed + idx * 17, fm);
  });

  for (let y = Math.floor(crownY + 1); y <= ry; y++) {
    const t = (ry - y) / trunkLen;
    const cx = trunkCX(y);
    const flare = t < 0.10 ? 3.36 * scale * Math.pow((0.10 - t) / 0.10, 2.1) : 0;
    const hw = (2.08 + (1.0 - t) * 1.52) * scale + flare;
    const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
    const span = Math.max(1, x1 - x0);
    const isRing = (y % 4 === 0);
    const isSub = (y % 4 === 3);
    for (let x = x0; x <= x1; x++) {
      const nx = (x - x0) / span;
      const hv = (hash2D(x * 3, y * 5) - 0.5) * 0.16;
      let key;
      if (isRing) key = nx < 0.30 ? "d" : "e";
      else if (isSub && nx > 0.12 && nx < 0.88) key = nx > 0.48 ? "d" : "b";
      else {
        const s = nx + hv;
        key = s < 0.30 ? "k" : s < 0.62 ? "b" : s < 0.86 ? "d" : "e";
      }
      dot(x, y, key);
    }
  }
  for (let ox = -12; ox <= 12; ox++) {
    if (hash2D(rx + ox * 2, ry + seed) > 0.48) {
      const oy = Math.abs(ox) > 6 ? 0 : 1;
      dot(rx + ox * scale, ry + oy, Math.abs(ox) > 5 ? "M" : "D");
      if (hash2D(rx + ox * 5, ry + 3) > 0.64) dot(rx + ox * scale, ry + oy - 1, "B");
    }
  }

  for (let dy = -6; dy <= 8; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      if ((dx * dx) / 36 + (dy * dy) / 49 <= 1.0) {
        const hv = hash2D(crownX + dx, crownY + dy);
        dot(crownX + dx * scale, crownY + dy * scale, hv > 0.62 ? "w" : hv > 0.25 ? "f" : "z");
      }
    }
  }

  const midFronds = [
    [174, 62 + r() * 5, 16, 15, "normal"],
    [196, 60 + r() * 5, 18, 15, "normal"],
    [185, 58 + r() * 4, 15, 14, "normal"],
    [6,   62 + r() * 5, 16, 15, "normal"],
    [-16, 60 + r() * 5, 18, 15, "normal"],
    [-5,  58 + r() * 4, 15, 14, "normal"],
    [158, 56 + r() * 5, 16, 14, "normal"],
    [22,  56 + r() * 5, 16, 14, "normal"]
  ];
  midFronds.forEach(([a, ln, dr, ll, fm], idx) => {
    drawFrondStraightBend(crownX, crownY - scale, a + (r() - 0.5) * 5, ln, dr, ll, "mid", seed + 100 + idx * 19, fm);
  });

  const topFronds = [
    [-96,  52 + r() * 5, 8,  13, "upright"],
    [-124, 56 + r() * 5, 14, 14, "normal"],
    [-56,  56 + r() * 5, 14, 14, "normal"],
    [-146, 58 + r() * 5, 18, 14, "normal"],
    [-34,  58 + r() * 5, 18, 14, "normal"],
    [-74,  50 + r() * 4, 10, 12, "upright"]
  ];
  topFronds.forEach(([a, ln, dr, ll, fm], idx) => {
    drawFrondStraightBend(crownX, crownY - 3 * scale, a + (r() - 0.5) * 5, ln, dr, ll, "top", seed + 200 + idx * 23, fm);
  });

  const bunches = [
    [crownX - 10 * scale, crownY + 7 * scale,  4],
    [crownX + 10 * scale, crownY + 6 * scale,  4],
    [crownX - 14 * scale, crownY + 20 * scale, 3],
    [crownX + 16 * scale, crownY + 18 * scale, 4]
  ];
  bunches.forEach(([bcx, bcy, cnt], bIdx) => {
    dot((crownX + bcx) * 0.5, (crownY + bcy) * 0.5, "f");
    for (let k = 0; k < cnt; k++) {
      const ang = k * ((Math.PI * 2) / cnt) + bIdx * 0.7;
      drawCoconut(bcx + Math.cos(ang) * 3.3 * scale, bcy + Math.sin(ang) * 2.8 * scale, (k % 2 === 0 ? 3.0 : 2.6) * scale);
    }
  });

  drawFrondStraightBend(crownX, crownY + 5 * scale, 102 + (r() - 0.5) * 10, 40 + r() * 4, 6, 14, "top", seed + 301, "front");
}
