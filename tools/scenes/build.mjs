// Draws the moving pictures of the cards into public/dashboard: node tools/scenes/build.mjs [name…]
// A sheet is a 176×96 backdrop, then four rows of eight 96×88 poses: one row that loops, three that play once.
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { surface } from "./pixels.mjs";
import { backdrop } from "./scenery.mjs";
import { scenes } from "./scenes.mjs";

const wanted = process.argv.slice(2);
for (const [name, [background, draw]] of Object.entries(scenes)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const layers = [], layer = (width, height, left, top) => layers.push({ input: surface(width, height), raw: { width, height, channels: 4 }, left, top });
  layer(176, 96, 0, 0);
  backdrop(background);
  for (let frame = 0; frame < 32; frame++) {
    layer(96, 88, frame % 8 * 96, 96 + Math.floor(frame / 8) * 88);
    draw(frame % 8, frame < 8 ? -1 : frame - 8);
  }
  await sharp({ create: { width: 768, height: 448, channels: 4, background: "#00000000" } })
    .composite(layers).webp({ lossless: true, effort: 6 }).toFile(fileURLToPath(new URL(`../../public/dashboard/${name}.webp`, import.meta.url)));
  console.log(name);
}
