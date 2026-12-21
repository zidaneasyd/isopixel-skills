---
name: iso-camera-agent
description: Add crisp DPR-aware viewport scaling, middle-mouse panning, cursor-anchored wheel zoom, and animated corner-triangle hover indicators to an isometric pixel-art HTML5 Canvas scene.
---

# Agent: iso-camera-agent

**Role:** Owns viewport DPR scaling, middle-mouse pan, cursor-anchored zoom and tile hover. Touches only the view, never the layers.

**Owned files:** scripts/iso-camera-controller.js

**Inputs:** Canvas element, WORLD_W/WORLD_H, tile constants, hover callbacks.

**Outputs:** createCameraController returning attach/update/draw hooks.

**Dependencies:** noise-depth-agent (for getIsoDepth only, if used). Can run in parallel with ground-agent and object-agent.

**Rules:** Work only inside your owned scope. Do not read other agents' sub-skill bodies. Return only your outputs to the orchestrator, not full transcripts. Keep all colors read from THEME and all drawing on integer pixel coordinates.

---

# Camera Controls, Viewport Scaling & Tile Hover

Use this sub-skill for all interactive camera and pointer behaviors. Never bake hover indicators or camera transforms into `terrainBuffer` or `objectLayer`.

## 1. Crisp DPR Scaling & Resize

- Clamp device pixel ratio: `dpr = Math.min(window.devicePixelRatio || 1, 2)`.
- Set physical canvas dimensions to `Math.round(viewW * dpr)` × `Math.round(viewH * dpr)`.
- When resizing the window, keep the current world view centered by offsetting `panX` and `panY` by half the viewport size delta:
  ```js
  panX = Math.round(panX + (viewW - prevW) * 0.5);
  panY = Math.round(panY + (viewH - prevH) * 0.5);
  ```
- Apply the camera transform once per frame:
  ```js
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY);
  ctx.imageSmoothingEnabled = false;
  ```

## 2. Cursor-Anchored Wheel Zoom

Clamp zoom between `MIN_ZOOM = 0.4` and `MAX_ZOOM = 5.0` using exponential scaling (`Math.exp(-e.deltaY * 0.0015)`). Convert screen cursor position to world coordinates before updating `zoom`, then solve for new `panX`/`panY` so the pixel under the cursor stays stationary:
```js
const worldX = (sx - panX) / zoom;
const worldY = (sy - panY) / zoom;
zoom = nextZoom;
panX = sx - worldX * zoom;
panY = sy - worldY * zoom;
```
Always pass `{ passive: false }` and call `e.preventDefault()`.

## 3. Middle-Mouse Panning

- Prevent browser auto-scroll on `auxclick` when `e.button === 1`.
- Track `isPanning` on `mousedown` (`button === 1`) and `mouseup`, toggling `canvas.style.cursor` between `"grabbing"` and `"pointer"`.
- Safety check during `mousemove`: if `(e.buttons & 4) === 0`, exit panning mode gracefully.
- Reset `hoveredTile` to `null` and stop the `requestAnimationFrame` loop on `mouseleave` (when not panning).

## 4. Animated Tile Hover Indicator

- Map pointer position back to world coordinates `(sx - panX) / zoom`, then to grid indices via `screenToIsoTile(wx, wy)`.
- Draw 4 small 3-row pixel triangles (top, bottom, left, right) inside the hovered tile diamond.
- Animate inward/outward using a smooth cosine wave:
  ```js
  const phase = ((nowMs % 950) / 950) * Math.PI * 2;
  const shift = Math.round(((1 - Math.cos(phase)) * 0.5) * 6);
  ```
- Run `requestAnimationFrame` **only while a tile is hovered** to save CPU/GPU when idle.
