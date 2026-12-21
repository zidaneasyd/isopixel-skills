/**
 * iso-reflection.js
 * Static, pixel-crisp reflections for objects above an isometric water surface.
 */
import { fbmNoise } from "./noise-and-dither.js";

const clamp01 = (value) => Math.max(0, Math.min(1, value));

export function createWaterSurfaceMask(width, height, surfaceAt, waterSurface = "water") {
  if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1) {
    throw new RangeError("mask width and height must be positive integers");
  }
  if (typeof surfaceAt !== "function") {
    throw new TypeError("surfaceAt must return the active surface at integer world coordinates");
  }

  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const maskCtx = mask.getContext("2d");
  const image = maskCtx.createImageData(width, height);
  const data = image.data;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (surfaceAt(x, y) === waterSurface) {
        data[(y * width + x) * 4 + 3] = 255;
      }
    }
  }
  maskCtx.putImageData(image, 0, 0);
  return mask;
}

export function getReflectionSectorWeight(
  object,
  pond,
  {
    centerAngle = Math.PI / 2,
    halfAngle = Math.PI * 0.34,
    featherAngle = Math.PI / 24
  } = {}
) {
  const dx = (object.x - pond.cx) / pond.rx;
  const dy = (pond.cy - object.y) / pond.ry;
  const angle = Math.atan2(dy, dx);
  const delta = Math.abs(Math.atan2(
    Math.sin(angle - centerAngle),
    Math.cos(angle - centerAngle)
  ));

  if (delta >= halfAngle) return 0;
  const weight = clamp01((halfAngle - delta) / featherAngle);
  return weight * weight * (3 - 2 * weight);
}

export function buildIsoReflectionLayer({
  pond,
  width = null,
  height = null,
  surfaceAt,
  waterSurface = "water",
  waterMask = null,
  objects,
  drawObject,
  centerAngle = Math.PI / 2,
  halfAngle = Math.PI * 0.34,
  featherAngle = Math.PI / 24,
  tint = [34, 79, 103],
  tintAlpha = 0.35,
  distortionPx = 5,
  rowNoiseScale = 17,
  bandNoiseScale = 29,
  minBandNoise = 0.22,
  rowAlphaMin = 0.75,
  rowAlphaRange = 0.25
}) {
  if (!Array.isArray(objects) || typeof drawObject !== "function") {
    throw new TypeError("objects and drawObject are required");
  }
  if (typeof surfaceAt !== "function") {
    throw new TypeError("surfaceAt is required so reflections can be restricted to the active water tile");
  }
  if (!(pond.rx > 0) || !(pond.ry > 0)) {
    throw new RangeError("pond rx and ry must be greater than zero");
  }

  const maskWidth = width ?? waterMask?.width;
  const maskHeight = height ?? waterMask?.height;
  if (!Number.isInteger(maskWidth) || maskWidth < 1 || !Number.isInteger(maskHeight) || maskHeight < 1) {
    throw new TypeError("provide positive integer width and height or a waterMask");
  }
  if (waterMask && (!Number.isInteger(waterMask.width) || !Number.isInteger(waterMask.height))) {
    throw new TypeError("waterMask must be a canvas with integer dimensions");
  }
  if (waterMask && (waterMask.width !== maskWidth || waterMask.height !== maskHeight)) {
    throw new RangeError("waterMask dimensions must match width and height");
  }
  const surfaceMask = createWaterSurfaceMask(maskWidth, maskHeight, surfaceAt, waterSurface);
  if (waterMask) {
    const maskCtx = surfaceMask.getContext("2d");
    maskCtx.globalCompositeOperation = "destination-in";
    maskCtx.drawImage(waterMask, 0, 0);
    maskCtx.globalCompositeOperation = "source-over";
  }

  const source = document.createElement("canvas");
  source.width = maskWidth;
  source.height = maskHeight;
  const sourceCtx = source.getContext("2d");
  sourceCtx.imageSmoothingEnabled = false;

  for (const object of objects) {
    const weight = getReflectionSectorWeight(object, pond, { centerAngle, halfAngle, featherAngle });
    if (weight === 0) continue;

    sourceCtx.save();
    sourceCtx.globalAlpha = weight;
    sourceCtx.translate(0, object.y * 2);
    sourceCtx.scale(1, -1);
    drawObject(sourceCtx, object);
    sourceCtx.restore();
  }

  sourceCtx.globalCompositeOperation = "destination-in";
  sourceCtx.drawImage(surfaceMask, 0, 0);
  sourceCtx.globalCompositeOperation = "source-atop";
  sourceCtx.fillStyle = `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${tintAlpha})`;
  sourceCtx.fillRect(0, 0, maskWidth, maskHeight);
  sourceCtx.globalCompositeOperation = "source-over";

  const reflection = document.createElement("canvas");
  reflection.width = maskWidth;
  reflection.height = maskHeight;
  const reflectionCtx = reflection.getContext("2d");
  reflectionCtx.imageSmoothingEnabled = false;

  for (let y = 0; y < maskHeight; y++) {
    const wave = fbmNoise(0, y, rowNoiseScale, 2, 191, 613);
    const offsetX = Math.round((wave - 0.5) * distortionPx);
    const band = fbmNoise(0, y, bandNoiseScale, 2, 347, 109);
    if (band < minBandNoise) continue;

    reflectionCtx.globalAlpha = rowAlphaMin + band * rowAlphaRange;
    reflectionCtx.drawImage(source, 0, y, maskWidth, 1, offsetX, y, maskWidth, 1);
  }

  reflectionCtx.globalAlpha = 1;
  reflectionCtx.globalCompositeOperation = "destination-in";
  reflectionCtx.drawImage(surfaceMask, 0, 0);
  reflectionCtx.globalCompositeOperation = "source-over";
  return reflection;
}
