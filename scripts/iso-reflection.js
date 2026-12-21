/**
 * iso-reflection.js
 * Static, pixel-crisp object reflections clipped to connected water bodies.
 */
import { fbmNoise } from "./noise-and-dither.js";

function findWaterComponents(width, height, surfaceAt, waterSurface, minArea) {
  const size = width * height;
  const water = new Uint8Array(size);
  const labels = new Int32Array(size);
  const queue = new Int32Array(size);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (surfaceAt(x, y) === waterSurface) water[y * width + x] = 1;
    }
  }

  const components = [];
  let nextLabel = 0;
  for (let start = 0; start < size; start++) {
    if (!water[start] || labels[start]) continue;

    const id = ++nextLabel;
    let head = 0;
    let tail = 0;
    let minX = width, minY = height, maxX = -1, maxY = -1;
    queue[tail++] = start;
    labels[start] = id;

    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = Math.floor(index / width);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);

      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox === 0 && oy === 0) continue;
          const nx = x + ox;
          const ny = y + oy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const neighbor = ny * width + nx;
          if (!water[neighbor] || labels[neighbor]) continue;
          labels[neighbor] = id;
          queue[tail++] = neighbor;
        }
      }
    }

    if (tail >= minArea) {
      components.push({
        id,
        area: tail,
        x: minX,
        y: minY,
        width: maxX - minX + 1,
        height: maxY - minY + 1
      });
    }
  }

  return components.map((component) => {
    const mask = document.createElement("canvas");
    mask.width = component.width;
    mask.height = component.height;
    const ctx = mask.getContext("2d");
    const image = ctx.createImageData(component.width, component.height);
    const data = image.data;

    for (let y = 0; y < component.height; y++) {
      for (let x = 0; x < component.width; x++) {
        const worldIndex = (component.y + y) * width + component.x + x;
        if (labels[worldIndex] === component.id) {
          data[(y * component.width + x) * 4 + 3] = 255;
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    return { ...component, mask };
  });
}

function defaultObjectBounds(object) {
  const width = object.width ?? 64;
  const height = object.height ?? 96;
  return {
    x: Math.round(object.x - width / 2),
    y: Math.round(object.y - height),
    width,
    height,
    baseY: object.baseY ?? object.y
  };
}

function intersects(a, b, margin = 0) {
  return a.x - margin < b.x + b.width
    && a.x + a.width + margin > b.x
    && a.y - margin < b.y + b.height
    && a.y + a.height + margin > b.y;
}

function renderObjectSprite(object, bounds, drawObject) {
  const sprite = document.createElement("canvas");
  sprite.width = Math.ceil(bounds.width);
  sprite.height = Math.ceil(bounds.height);
  const ctx = sprite.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.translate(-bounds.x, -bounds.y);
  drawObject(ctx, object);
  return sprite;
}

function buildComponentReflection(component, reflectiveObjects, options) {
  const { distortionPx, tint, tintAlpha, rowNoiseScale, bandNoiseScale, minBandNoise, rowAlphaMin, rowAlphaRange } = options;
  const source = document.createElement("canvas");
  source.width = component.width;
  source.height = component.height;
  const sourceCtx = source.getContext("2d");
  sourceCtx.imageSmoothingEnabled = false;

  for (const entry of reflectiveObjects) {
    const { bounds, sprite, reflectedBounds } = entry;
    if (!intersects(reflectedBounds, component, distortionPx)) continue;

    sourceCtx.save();
    sourceCtx.translate(-component.x, -component.y);
    sourceCtx.translate(0, bounds.baseY * 2);
    sourceCtx.scale(1, -1);
    sourceCtx.drawImage(sprite, bounds.x, bounds.y);
    sourceCtx.restore();
  }

  sourceCtx.globalCompositeOperation = "destination-in";
  sourceCtx.drawImage(component.mask, 0, 0);
  sourceCtx.globalCompositeOperation = "source-atop";
  sourceCtx.fillStyle = `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${tintAlpha})`;
  sourceCtx.fillRect(0, 0, component.width, component.height);
  sourceCtx.globalCompositeOperation = "source-over";

  const reflection = document.createElement("canvas");
  reflection.width = component.width;
  reflection.height = component.height;
  const reflectionCtx = reflection.getContext("2d");
  reflectionCtx.imageSmoothingEnabled = false;

  for (let y = 0; y < component.height; y++) {
    const worldY = component.y + y;
    const wave = fbmNoise(0, worldY, rowNoiseScale, 2, 191, 613);
    const offsetX = Math.round((wave - 0.5) * distortionPx);
    const band = fbmNoise(0, worldY, bandNoiseScale, 2, 347, 109);
    if (band < minBandNoise) continue;

    reflectionCtx.globalAlpha = rowAlphaMin + band * rowAlphaRange;
    reflectionCtx.drawImage(source, 0, y, component.width, 1, offsetX, y, component.width, 1);
  }

  reflectionCtx.globalAlpha = 1;
  reflectionCtx.globalCompositeOperation = "destination-in";
  reflectionCtx.drawImage(component.mask, 0, 0);
  reflectionCtx.globalCompositeOperation = "source-over";
  return {
    id: component.id,
    area: component.area,
    x: component.x,
    y: component.y,
    canvas: reflection
  };
}

export function buildIsoReflectionLayers({
  width,
  height,
  surfaceAt,
  waterSurface = "water",
  objects,
  drawObject,
  getObjectBounds = defaultObjectBounds,
  spriteCache = new Map(),
  minWaterArea = 8,
  distortionPx = 5,
  tint = [34, 79, 103],
  tintAlpha = 0.35,
  rowNoiseScale = 17,
  bandNoiseScale = 29,
  minBandNoise = 0.22,
  rowAlphaMin = 0.75,
  rowAlphaRange = 0.25
}) {
  if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1) {
    throw new RangeError("width and height must be positive integers");
  }
  if (typeof surfaceAt !== "function" || !Array.isArray(objects) || typeof drawObject !== "function") {
    throw new TypeError("surfaceAt, objects, and drawObject are required");
  }
  if (typeof getObjectBounds !== "function") {
    throw new TypeError("getObjectBounds must be a function");
  }
  if (!(spriteCache instanceof Map)) {
    throw new TypeError("spriteCache must be a Map");
  }
  if (!Number.isInteger(minWaterArea) || minWaterArea < 1) {
    throw new RangeError("minWaterArea must be a positive integer");
  }

  const components = findWaterComponents(width, height, surfaceAt, waterSurface, minWaterArea);
  if (components.length === 0 || objects.length === 0) return [];

  const reflectiveObjects = [];
  for (const object of objects) {
    const bounds = getObjectBounds(object);
    if (!bounds || ![bounds.x, bounds.y, bounds.width, bounds.height, bounds.baseY].every(Number.isFinite)
        || bounds.width <= 0 || bounds.height <= 0) {
      throw new TypeError("getObjectBounds must return finite x, y, width, height, and baseY values");
    }
    const reflectedBounds = {
      x: bounds.x,
      y: bounds.baseY * 2 - bounds.y - bounds.height,
      width: bounds.width,
      height: bounds.height
    };
    if (!components.some((component) => intersects(reflectedBounds, component, distortionPx))) continue;

    let sprite = spriteCache.get(object);
    if (!sprite) {
      sprite = renderObjectSprite(object, bounds, drawObject);
      spriteCache.set(object, sprite);
    }
    reflectiveObjects.push({ bounds, sprite, reflectedBounds });
  }

  const options = {
    distortionPx,
    tint,
    tintAlpha,
    rowNoiseScale,
    bandNoiseScale,
    minBandNoise,
    rowAlphaMin,
    rowAlphaRange
  };
  return components
    .map((component) => buildComponentReflection(component, reflectiveObjects, options))
    .filter((layer) => layer.canvas.width > 0 && layer.canvas.height > 0);
}
