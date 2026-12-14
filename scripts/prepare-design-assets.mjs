import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";

await mkdir("public/images", { recursive: true });
for (const [source, target, width, quality] of [
  ["socks.png", "festive-sock.webp", 700, 86],
  ["energyinfo.png", "energy-world.webp", 1536, 86], // the winter world next to the invitation text
  ["red socks logo wight.png", "brand-white.webp", 1600, 88],
  ["logo.png", "company-white.webp", 480, 100], // company logo, white; the source is only 466px wide, so it is never enlarged
]) {
  const info = await sharp(`project-docs/Red Socks/${source}`).trim().resize({ width, withoutEnlargement: true }).webp({ quality }).toFile(`public/images/${target}`);
  console.log(`${target}: ${info.width} × ${info.height}, ${info.size} bytes`);
}
await sharp("public/images/brand-white.webp").resize({ width: 500 }).png().toFile("public/images/og-brand.png");
await sharp("public/images/festive-sock.webp").resize({ width: 350 }).png().toFile("public/images/og-sock.png");
const licenses = await Promise.all(["manrope", "cormorant-garamond"].map(async name => `${name}\n\n${await readFile(`node_modules/@fontsource/${name}/LICENSE`, "utf8")}`));
await writeFile("public/font-licenses.txt", licenses.join("\n\n--------------------\n\n"), "utf8");
