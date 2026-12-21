/**
 * iso-camera-controller.js
 * Kontrol kamera interaktif: DPR scaling tajam, middle-mouse pan,
 * cursor-anchored wheel zoom, dan indikator hover segitiga animasi.
 */

import { screenToIsoTile, isoTileToScreenTop } from "./iso-ground-builder.js";

export function createCameraController(canvas, geom, theme, onRenderLayers, {
  minZoom = 0.4,
  maxZoom = 5.0,
  cycleMs = 950,
  maxShift = 6
} = {}) {
  const ctx = canvas.getContext("2d");

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let zoom = 1.0;
  let panX = Math.round((viewW - geom.worldW * zoom) * 0.5);
  let panY = Math.round((viewH - geom.worldH * zoom) * 0.5);

  let hoveredTile = null;
  let rafId = null;
  let isPanning = false;
  let lastPanX = 0;
  let lastPanY = 0;
  let lastPointerX = null;
  let lastPointerY = null;

  function drawCornerTriangles(tx, ty, nowMs) {
    const top = isoTileToScreenTop(geom, tx, ty);
    const sx = Math.round(top.x);
    const sy = Math.round(top.y);

    const phase = ((nowMs % cycleMs) / cycleMs) * Math.PI * 2;
    const shift = Math.round(((1 - Math.cos(phase)) * 0.5) * maxShift);

    const base = theme.cursor?.baseShade ?? 234;
    const amp = theme.cursor?.pulseAmp ?? 20;
    const blueOff = theme.cursor?.blueOffset ?? -16;
    const shade = Math.round(base + (shift / maxShift) * amp);
    ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${Math.min(255, shade + blueOff)})`;

    // Segitiga atas
    ctx.fillRect(sx - 1, sy + 1 + shift, 2, 1);
    ctx.fillRect(sx - 3, sy + 2 + shift, 6, 1);
    ctx.fillRect(sx - 4, sy + 3 + shift, 8, 1);

    // Segitiga bawah
    const botY = sy + geom.tileH;
    ctx.fillRect(sx - 1, botY - 2 - shift, 2, 1);
    ctx.fillRect(sx - 3, botY - 3 - shift, 6, 1);
    ctx.fillRect(sx - 4, botY - 4 - shift, 8, 1);

    // Segitiga kiri
    const leftX = sx - geom.halfTW;
    const midY = sy + geom.halfTH;
    ctx.fillRect(leftX + 2 + shift, midY - 1, 1, 2);
    ctx.fillRect(leftX + 3 + shift, midY - 2, 1, 4);
    ctx.fillRect(leftX + 4 + shift, midY - 3, 1, 6);

    // Segitiga kanan
    const rightX = sx + geom.halfTW;
    ctx.fillRect(rightX - 3 - shift, midY - 1, 1, 2);
    ctx.fillRect(rightX - 4 - shift, midY - 2, 1, 4);
    ctx.fillRect(rightX - 5 - shift, midY - 3, 1, 6);
  }

  function render(nowMs = performance.now()) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY);
    ctx.imageSmoothingEnabled = false;

    onRenderLayers(ctx);

    if (hoveredTile) {
      drawCornerTriangles(hoveredTile.tx, hoveredTile.ty, nowMs);
    }
    ctx.restore();
  }

  function loop(nowMs) {
    render(nowMs);
    rafId = hoveredTile ? requestAnimationFrame(loop) : null;
  }

  function updateHover(sx, sy) {
    const wx = (sx - panX) / zoom;
    const wy = (sy - panY) / zoom;
    const next = screenToIsoTile(geom, wx, wy);
    const changed = (next?.tx !== hoveredTile?.tx) || (next?.ty !== hoveredTile?.ty);
    if (changed) {
      hoveredTile = next;
      if (hoveredTile && rafId === null) rafId = requestAnimationFrame(loop);
    }
  }

  function resize() {
    const prevW = viewW;
    const prevH = viewH;
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    panX = Math.round(panX + (viewW - prevW) * 0.5);
    panY = Math.round(panY + (viewH - prevH) * 0.5);
    render();
  }

  canvas.addEventListener("auxclick", (e) => {
    if (e.button === 1) e.preventDefault();
  });

  canvas.addEventListener("mousedown", (e) => {
    if (e.button === 1) {
      e.preventDefault();
      isPanning = true;
      lastPanX = e.clientX;
      lastPanY = e.clientY;
      canvas.style.cursor = "grabbing";
    }
  });

  window.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    lastPointerX = sx;
    lastPointerY = sy;

    if (isPanning) {
      if ((e.buttons & 4) === 0) {
        isPanning = false;
        canvas.style.cursor = "pointer";
        updateHover(sx, sy);
        render();
        return;
      }
      panX += e.clientX - lastPanX;
      panY += e.clientY - lastPanY;
      lastPanX = e.clientX;
      lastPanY = e.clientY;
      render();
      return;
    }

    if (e.target === canvas) {
      updateHover(sx, sy);
      if (!hoveredTile) render();
    }
  });

  window.addEventListener("mouseup", (e) => {
    if (e.button === 1 && isPanning) {
      isPanning = false;
      canvas.style.cursor = "pointer";
      if (lastPointerX !== null && lastPointerY !== null) {
        updateHover(lastPointerX, lastPointerY);
      }
      render();
    }
  });

  canvas.addEventListener("mouseleave", () => {
    if (!isPanning && hoveredTile !== null) {
      hoveredTile = null;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      render();
    }
  });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const nextZoom = Math.min(maxZoom, Math.max(minZoom, zoom * Math.exp(-e.deltaY * 0.0015)));
    if (nextZoom === zoom) return;

    const wx = (sx - panX) / zoom;
    const wy = (sy - panY) / zoom;
    zoom = nextZoom;
    panX = sx - wx * zoom;
    panY = sy - wy * zoom;

    updateHover(sx, sy);
    render();
  }, { passive: false });

  window.addEventListener("resize", resize);
  resize();

  return { render, resize, getHoveredTile: () => hoveredTile };
}
