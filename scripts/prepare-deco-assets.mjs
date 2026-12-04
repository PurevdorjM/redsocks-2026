// Decorative brand assets: trims transparent canvas, resizes to display size, writes WebP to public/images/deco.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const SRC = "project-docs/Red Socks";
const OUT = "public/images/deco";
await mkdir(OUT, { recursive: true });

// [source, target, width, quality, trim?]
const items = [
  ["Branch_corner.png", "garland.webp", 520, 76, true],
  ["Branch 01.png", "branch-berries.webp", 520, 76, true],
  ["Branch 03.png", "branch-frost.webp", 480, 74, true],
  ["ornament-1.png", "ornament-gold.webp", 300, 82, true],
  ["ornament-2.png", "ornament-silver.webp", 260, 82, true],
  ["ornament-3.png", "ornament-ribbon.webp", 360, 82, true],
  ["ribbon.png", "ribbon.webp", 900, 82, true],
  ["3d stars.png", "stars.webp", 640, 82, true],
  ["snow.png", "snowflake.webp", 220, 80, true],
  ["helmet.png", "helmet.webp", 360, 84, true],
];

let total = 0;
for (const [source, target, width, quality, trim] of items) {
  let img = sharp(`${SRC}/${source}`, { limitInputPixels: false });
  if (trim) img = img.trim();
  const info = await img.resize({ width, withoutEnlargement: true }).webp({ quality, alphaQuality: 85 }).toFile(`${OUT}/${target}`);
  total += info.size;
  console.log(`${target.padEnd(24)} ${info.width}×${info.height}  ${(info.size / 1024).toFixed(0)} KB`);
}
console.log(`total ${(total / 1024).toFixed(0)} KB`);
