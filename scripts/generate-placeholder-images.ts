import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { CATEGORIES } from "../src/lib/constants";

const outDir = join(__dirname, "..", "public", "images", "categories");
mkdirSync(outDir, { recursive: true });

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function svgFor(name: string, color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color}" stop-opacity="0.9" />
      <stop offset="100%" stop-color="${color}" stop-opacity="0.55" />
    </linearGradient>
  </defs>
  <rect width="800" height="500" fill="url(#g)" />
  <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle"
    font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="40" font-weight="600" fill="white">
    ${escapeXml(name)}
  </text>
</svg>`;
}

for (const category of CATEGORIES) {
  const svg = svgFor(category.name, category.color);
  writeFileSync(join(outDir, `${category.slug}.svg`), svg, "utf8");
}

console.log(`Generated ${CATEGORIES.length} placeholder images in ${outDir}`);
