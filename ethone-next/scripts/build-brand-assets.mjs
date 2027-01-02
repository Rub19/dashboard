import sharp from "sharp";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const icons = resolve(root, "public/icons");
await mkdir(icons, { recursive: true });

const bars = (color) =>
  `<g fill="${color}"><rect x="6" y="8" width="52" height="11" rx="5.5"/><rect x="6" y="26.5" width="24" height="11" rx="5.5"/><rect x="6" y="45" width="52" height="11" rx="5.5"/></g>`;
const mark = (color, sun = "#ff5a36") => `${bars(color)}<circle cx="45" cy="32" r="8" fill="${sun}"/>`;
const sky = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1648"/><stop offset="1" stop-color="#3d429c"/></linearGradient></defs>`;
const placed = (scale) => `<g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${mark("#ffffff")}</g>`;
const svg = (content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Ethone">${content}</svg>\n`;

const tile = (scale, radius = 15) => svg(`${sky}<rect width="64" height="64" rx="${radius}" fill="url(#sky)"/>${placed(scale)}`);
const appIcon = tile(0.62);
const smallIcon = tile(0.76, 14);
const square = tile(0.6, 0);
const maskable = tile(0.5, 0);

await writeFile(resolve(icons, "ethone-icon.svg"), appIcon);
await writeFile(resolve(icons, "ethone-mark.svg"), svg(mark("currentColor")));
await writeFile(resolve(icons, "ethone-mask-icon.svg"), svg(mark("#000", "#000")));

const render = (source, size) => sharp(Buffer.from(source), { density: 1200 }).resize(size, size).png({ compressionLevel: 9 });
for (const size of [16, 32, 48, 64]) await render(smallIcon, size).toFile(resolve(icons, `ethone-favicon-${size}.png`));
await render(square, 180).toFile(resolve(icons, "ethone-apple-touch-180.png"));
await render(appIcon, 192).toFile(resolve(icons, "ethone-icon-192.png"));
await render(appIcon, 512).toFile(resolve(icons, "ethone-icon-512.png"));
await render(maskable, 512).toFile(resolve(icons, "ethone-icon-maskable-512.png"));

const icoSizes = [16, 32, 48];
const images = await Promise.all(icoSizes.map((size) => render(smallIcon, size).toBuffer()));
const header = Buffer.alloc(6);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(icoSizes.length, 4);
let offset = 6 + 16 * icoSizes.length;
const entries = images.map((image, index) => {
  const entry = Buffer.alloc(16);
  entry.writeUInt8(icoSizes[index], 0);
  entry.writeUInt8(icoSizes[index], 1);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(image.length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += image.length;
  return entry;
});
await writeFile(resolve(icons, "favicon.ico"), Buffer.concat([header, ...entries, ...images]));
await copyFile(resolve(icons, "favicon.ico"), resolve(root, "public/favicon.ico"));

console.log("Logo écrit dans public/icons et public/favicon.ico");
