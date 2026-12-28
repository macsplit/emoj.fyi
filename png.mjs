import sharp from 'sharp';
import { limited } from './limit.mjs';
import { render, renderError, escapeXml, speechLayout } from './render.mjs';

sharp.concurrency(1);
sharp.cache(false); // finished PNGs are cached below instead

export const SCALE = 1.5, WIDTH = 800 * SCALE, HEIGHT = 600 * SCALE; // big enough for large previews
const KEEP = 200;
const cache = new Map(); // canonical sentence -> promise of PNG bytes, oldest first

const raster = (svg) => sharp(Buffer.from(svg), { density: 72 * SCALE });
// Full colour: a 256-colour palette is smaller, but its dithering shows in the dark gradients.
const finish = (image) => image.removeAlpha().png({ compressionLevel: 6 }).toBuffer();

async function draw(scene) {
  if (!scene.speech) return finish(raster(render(scene)));
  // The SVG rasterizer flattens emoji to silhouettes, so Pango draws the words instead.
  const { lines, size, x, y, w, h } = speechLayout(scene);
  const words = await sharp({ text: {
    text: `<span foreground="#26231e" line_height="${Math.round(size * 1.25 * SCALE * 1024)}">${lines.map(escapeXml).join('\n')}</span>`,
    font: `sans-serif Semi-Bold ${size}`, dpi: 72 * SCALE, align: 'center', rgba: true,
  } }).resize({ width: Math.floor(w * SCALE), height: Math.floor(h * SCALE), fit: 'inside', withoutEnlargement: true })
    .png().toBuffer({ resolveWithObject: true });
  return finish(raster(render(scene, { words: false })).composite([{
    input: words.data,
    left: Math.round(x * SCALE - words.info.width / 2),
    top: Math.round(y * SCALE - words.info.height / 2),
  }]));
}

/** PNG of a scene at rest (no animation). Recent ones are kept in memory. */
export function toPng(scene, client) {
  const key = scene.canonical;
  const png = cache.get(key) ?? limited(client, () => draw(scene));
  cache.delete(key); // re-added as the most recent
  cache.set(key, png);
  png.catch(() => cache.delete(key));
  if (cache.size > KEEP) cache.delete(cache.keys().next().value);
  return png;
}

export const errorPng = (message, client) => limited(client, () => finish(raster(renderError(message))));
