/**
 * scripts/iso-free-placement.js
 * Free continuous (x, y) isometric object scatter with 2:1 elliptical
 * collision checking (no 1-object-per-tile restriction).
 */

export function insideSafeDiamond(geom, x, y, marginNorm = 0.045) {
  const dx = Math.abs(x + 0.5 - geom.cx) / geom.halfW;
  const dy = Math.abs(y + 0.5 - geom.midY) / geom.halfH;
  return (dx + dy) <= (1.0 - marginNorm);
}

export function nearSurface(fastSurfaceAt, x, y, targetSurf, radius = 16, dirs = 8) {
  for (let i = 0; i < dirs; i++) {
    const a = (i / dirs) * Math.PI * 2;
    const sx = Math.round(x + Math.cos(a) * radius);
    const sy = Math.round(y + Math.sin(a) * radius * 0.55);
    if (fastSurfaceAt(sx, sy) === targetSurf) return true;
  }
  return false;
}

export function collidesIsometric(placed, x, y, colR, isoYScale = 1.82) {
  for (let i = 0; i < placed.length; i++) {
    const o = placed[i];
    const minDist = colR + o.colR;
    const dx = x - o.x;
    const dy = (y - o.y) * isoYScale;
    if (dx * dx + dy * dy < minDist * minDist) return true;
  }
  return false;
}

export function scatterFreeObjects(geom, rngFn, fastSurfaceAt, specs, baseSeed = 2026) {
  const r = rngFn(baseSeed);
  const placed = [];
  let nextSeed = baseSeed + 10;

  for (const spec of specs) {
    let added = 0;
    let tries = 0;
    const maxTries = spec.maxTries ?? 450;
    while (added < spec.count && tries < maxTries) {
      tries++;
      let x;
      let y;
      if (spec.focus) {
        const ang = r() * Math.PI * 2;
        const rad = Math.sqrt(r()) * spec.focus.r;
        x = Math.round(spec.focus.x + Math.cos(ang) * rad);
        y = Math.round(spec.focus.y + Math.sin(ang) * rad * 0.55);
      } else {
        const u = r();
        const v = r();
        x = Math.round(geom.cx + (u - v) * geom.halfW);
        y = Math.round(geom.topY + (u + v) * geom.halfH);
      }
      if (!insideSafeDiamond(geom, x, y, spec.edgeMargin ?? 0.055)) continue;
      if (spec.yMaxFrac != null && y > geom.topY + geom.halfH * 2 * spec.yMaxFrac) continue;
      if (spec.yMinFrac != null && y < geom.topY + geom.halfH * 2 * spec.yMinFrac) continue;

      const surf = fastSurfaceAt(x, y);
      if (!surf || !spec.predicate(x, y, surf, r)) continue;

      const colR = spec.colR(r);
      if (collidesIsometric(placed, x, y, colR)) continue;

      placed.push(spec.make(x, y, colR, nextSeed++, r, added));
      added++;
    }
  }

  return placed;
}
