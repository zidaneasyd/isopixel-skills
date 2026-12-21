/**
 * iso-reflection.js
 * Static, pixel-crisp reflections for objects above an isometric water surface.
 */
import { fbmNoise } from "./noise-and-dither.js";

const clamp01 = (value) => Math.max(0, Math.min(1, value));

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
  waterMask,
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
  if (!waterMask || !Number.isInteger(waterMask.width) || !Number.isInteger(waterMask.height)) {
    throw new TypeError("waterMask must be a canvas with integer dimensions");
  }
  if (!Array.isArray(objects) || typeof drawObject !== "function") {
    throw new TypeError("objects and drawObject are required");
  }
  if (!(pond.rx > 0) || !(pond.ry > 0)) {
    throw new RangeError("pond rx and ry must be greater than zero");
  }

  const width = waterMask.width;
  const height = waterMask.height;
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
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
  sourceCtx.drawImage(waterMask, 0, 0);
  sourceCtx.globalCompositeOperation = "source-atop";
  sourceCtx.fillStyle = `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${tintAlpha})`;
  sourceCtx.fillRect(0, 0, width, height);
  sourceCtx.globalCompositeOperation = "source-over";

  const reflection = document.createElement("canvas");
  reflection.width = width;
  reflection.height = height;
  const reflectionCtx = reflection.getContext("2d");
  reflectionCtx.imageSmoothingEnabled = false;

  for (let y = 0; y < height; y++) {
    const wave = fbmNoise(0, y, rowNoiseScale, 2, 191, 613);
    const offsetX = Math.round((wave - 0.5) * distortionPx);
    const band = fbmNoise(0, y, bandNoiseScale, 2, 347, 109);
    if (band < minBandNoise) continue;

    reflectionCtx.globalAlpha = rowAlphaMin + band * rowAlphaRange;
    reflectionCtx.drawImage(source, 0, y, width, 1, offsetX, y, width, 1);
  }

  reflectionCtx.globalAlpha = 1;
  reflectionCtx.globalCompositeOperation = "destination-in";
  reflectionCtx.drawImage(waterMask, 0, 0);
  reflectionCtx.globalCompositeOperation = "source-over";
  return reflection;
}
