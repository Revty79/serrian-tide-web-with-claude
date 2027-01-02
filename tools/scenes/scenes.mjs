// One function draws one card's picture. `t` is the step of the quiet loop (0 to 7). `f` is the step of the
// short story that plays when somebody points at the card (0 to 23), or -1 while it only loops.
import { dot, glow, line, noise, oval, poly, rect, sprite } from "./pixels.mjs";
import { crate, dark, gold, ink, lamp, peak, pine, platform, shine, star, wood } from "./scenery.mjs";

const wave = [0, 1, 2, 1, 0, -1, -2, -1], paper = "f9d792", ivory = "fff0cf", ice = "b2fff8", ruby = "d33745";
/** Goes from 0 up to `max` and back between two steps of the story. */
const rise = (f, from, to, max, slope = 5) => Math.round(max * Math.max(0, Math.min(1, (f - from) / slope, (to - f) / slope)));
const walk = [0, 1, 2, 0, 3, 4];

function sparkles(t, color, x, y, w, h, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = x + noise(i, 3) * w, b = y + (noise(i, 4) * h - t * h / 8 + h) % h;
    if ((i + t) % 7 === 0) star(a, b, color); else dot(a, b, color, .84);
  }
}
function fire(x, y, t, h) {
  glow(x, y - 3, h * 2 + 3, "ff6619", .7);
  for (let i = -1; i <= 1; i++) {
    const n = h + wave[(t + i * 3 + 8) % 8] - Math.abs(i) * 3, u = x + i * 2;
    poly("f44918", u - 3, y, u + wave[(t + i + 8) % 8] / 2, y - n, u + 3, y);
    poly("ffad1c", u - 2, y, u, y - n * .66, u + 2, y);
    poly("fff598", u - 1, y, u, y - n * .4, u + 1, y);
  }
}
function pawn(x, y, color, size = 1) {
  oval(x, y, 4, 2, ink); oval(x, y - 1, 4, 1, gold);
  poly(color, x - 3, y - 2, x - 1, y - 8 - size, x + 1, y - 8 - size, x + 3, y - 2);
  line(x - 2, y - 3, x - 1, y - 8 - size, shine);
  oval(x, y - 10 - size, 2, 2, color); dot(x - 1, y - 11 - size, "ffffff");
}
function bubble(x, y, t, text) {
  rect(x - 8, y - 6, 17, 11, ink); rect(x - 7, y - 5, 15, 9, ivory); poly(ivory, x - 3, y + 3, x + 2, y + 3, x - 3, y + 8);
  if (text) { rect(x, y - 4, 2, 5, ruby); rect(x, y + 2, 2, 1, ruby); }
  else for (let i = 0; i < 3; i++) rect(x - 5 + i * 4, y - 1 - (t % 3 === i ? 1 : 0), 2, 2, dark);
}
/** A ten-sided die. Turning it only moves its edges. */
function die(x, y, turn = 0, color = "8a4fe0", size = 7) {
  const k = [0, 2, 3, 2][(turn % 4 + 4) % 4];
  poly(ink, x - size - 1, y, x, y - size - 2, x + size + 1, y, x, y + size + 2);
  poly(color, x - size, y, x, y - size - 1, x + size, y, x, y + size + 1);
  poly("c9a6ff", x - size, y, x, y - size - 1, x + k - 1, y + 1);
  poly("ffffff", x - size + 2, y - 1, x, y - size, x - 1 + k, y - 1);
  line(x, y - size, x + k - 1, y + 2, ivory); line(x + k - 1, y + 2, x - size + 1, y, ivory); line(x + k - 1, y + 2, x + size - 1, y, ivory); line(x + k - 1, y + 2, x, y + size, ivory);
}
/** A book lying open. `turn` from 0 to 8 lifts one page across it. */
function book(x, y, w, color, turn = 0) {
  poly(ink, x - w - 2, y + 2, x - w + 4, y - 12, x + w - 4, y - 12, x + w + 2, y + 2, x, y + 6);
  poly(color, x - w, y + 1, x - w + 4, y - 11, x + w - 4, y - 11, x + w, y + 1, x, y + 5);
  poly(paper, x - w + 2, y - 1, x - w + 6, y - 11, x, y - 9, x, y + 3); poly(ivory, x + w - 2, y - 1, x + w - 6, y - 11, x, y - 9, x, y + 3);
  for (let i = 0; i < 4; i++) { rect(x - w + 7, y - 8 + i * 2.4, w - 11 - i % 2 * 3, 1, "ae7452"); rect(x + 4, y - 8 + i * 2.4, w - 12 - i % 2 * 2, 1, "ae7452"); }
  line(x, y - 10, x, y + 4, "b87f46", 1);
  if (turn > 0 && turn < 8) { const u = (4 - turn) / 4 * (w - 4), h = 7 * (1 - Math.abs(4 - turn) / 4); poly("fff8e2", x, y + 2, x, y - 10, x + u, y - 12 - h, x + u, y - 1 - h); line(x + u, y - 12 - h, x + u, y - 1 - h, "d9a866"); }
}

// Convergence: what a G.O.D. can open.
function prepare(t, f) {
  platform(48, 67, 43, 11, dark, "7b4b3a", "c98a4a", 5);
  glow(48, 40, 34, "ffb347", .5);
  sprite("warden", 48, 53, t < 4 ? 0 : 5, 1.02, 1.5);
  poly("b5733c", 9, 60, 20, 45, 76, 45, 87, 60); poly(paper, 11, 59, 21, 46, 75, 46, 85, 59);
  for (let i = 0; i < 4; i++) pine(24 + i * 5, 55 + i % 2 * 2, 7);
  line(28, 57, 44, 51, "47a5c8", 2); line(44, 51, 58, 57, "47a5c8", 2); peak(70, 56, 8);
  rect(9, 60, 79, 3, wood); rect(9, 60, 79, 1, gold); rect(9, 63, 79, 5, dark);
  for (const x of [13, 79]) { rect(x, 66, 5, 9, ink); rect(x + 1, 66, 2, 9, wood); }
  const colors = ["4bb6cf", ruby, "71d06a"];
  for (let i = 0; i < 3; i++) {
    const x = 36 + i * 13, lift = f < 0 ? 0 : rise(f, i * 3, 23 - (2 - i) * 2, 12, 3);
    if (f < 0 || lift > 0) { const y = 58 - (f < 0 ? 0 : 12 - lift) + (i === t % 3 && f < 0 ? -1 : 0); pawn(x, y, colors[i]); if (lift && lift < 12) glow(x, y - 5, 10, ice, .8); }
  }
  if (f > 9 && f < 21) { star(36, 40, shine, 2); star(62, 38 + wave[t], ice, 2); }
  rect(82, 46, 4, 9, ivory); glow(84, 43, 13, "ff9e24", .85); oval(84, 43 + (t % 2), 1, 3, "ffcf5a"); dot(84, 44, "ffffff");
}
function quickStart(t, f) {
  platform(48, 68, 44, 11, dark, "6b3a30", "b26937", 5);
  const cheer = f > 13 && f < 22 ? 1 : 0;
  sprite("guard", 17, 69 - cheer * (f % 2) * 2, 12 + (t < 4 ? 0 : 5), .98, 1.55);
  sprite("warden", 79, 70 - cheer * ((f + 1) % 2) * 2, 6 + (t < 4 ? 5 : 0), .98, 1.55);
  oval(48, 56, 20, 7, ink); oval(48, 54, 20, 7, wood); oval(48, 53, 19, 6, "b26937"); oval(48, 53, 15, 4, "2f7a63"); oval(48, 52, 14, 3, "3d9a78");
  rect(44, 60, 9, 11, ink); rect(45, 60, 7, 11, wood); rect(46, 60, 2, 11, "c87938"); oval(48, 72, 9, 2, ink);
  glow(48, 46, 24, "ffcf6a", .45);
  // Two dice leave the hand, bounce and lie still.
  const s = f < 0 ? 24 : f, roll = (from, to, late) => {
    const k = Math.max(0, Math.min(1, (s - late) / 11)), height = s < late ? 0 : k < .62 ? Math.sin(k / .62 * Math.PI) * 32 : Math.abs(Math.sin((k - .62) / .38 * Math.PI)) * 8;
    return [from + (to - from) * k, 50 - height, k < 1 ? s : 0];
  };
  const [a, b, c] = roll(28, 42, 0), [u, v, w] = roll(26, 55, 3);
  die(a, b, c, "8a4fe0", 5); die(u, v, w, "d0402f", 5);
  if (f >= 14 && f < 23) { star(48, 34 - rise(f, 14, 23, 5), shine, 4); sparkles(t, "ffe08a", 30, 26, 38, 20, 9); }
  if (f < 0) star(t < 4 ? 43 : 56, 44, "ffffff", t % 4 === 2 ? 1 : 0);
}
function chronicle(t, f) {
  platform(48, 69, 42, 10, "2b2250", "5a478c", "a98bf0", 5);
  rect(41, 58, 15, 11, ink); rect(42, 58, 13, 11, "51406f"); rect(44, 58, 2, 11, "8a74b8"); rect(38, 56, 21, 3, "8a74b8");
  glow(48, 42, 38, "b48cff", .6);
  const grown = rise(f, 5, 23, 24, 7), turning = f >= 0 && f < 8 ? f : f >= 0 && f < 15 ? f - 7 : 0;
  book(48, 53, 31, "8f2f4a", turning);
  if (grown > 2) {
    // Yesterday's story stands up out of the pages.
    const y = 46, tower = (x, w, h, roof) => { const n = Math.round(h * grown / 24); rect(x, y - n, w, n, "d8c3ff"); rect(x + w - 2, y - n, 2, n, "8f79c6"); rect(x + Math.floor(w / 2) - 1, y - n + 3, 2, Math.max(0, Math.min(3, n - 4)), shine); poly(roof, x - 2, y - n, x + w / 2, y - n - 8, x + w + 1, y - n); };
    tower(30, 8, 17, "5f8fe0"); tower(58, 8, 15, "5f8fe0"); tower(42, 12, 24, ruby);
    rect(36, y - Math.round(grown / 3), 24, Math.round(grown / 3), "b9a2ea"); line(48, y - grown - 16, 48, y - grown - 8, gold); poly(gold, 49, y - grown - 16, 56, y - grown - 14, 49, y - grown - 11);
    if (grown > 14) sprite("bat", 72 - Math.max(0, f - 9) * 2, 28 + wave[t], [6, 7, 8, 9, 10, 11, 10, 7][t], .55, 1.6);
    sparkles(t, "ffe8a6", 24, 12, 48, 34, 9);
  } else {
    const y = 27 + wave[t]; line(50, y + 15, 66, y - 9, wood, 2); poly("8a61c7", 53, y + 7, 57, y - 6, 69, y - 14, 67, y + 3); poly("d0cffb", 53, y + 7, 57, y - 6, 69, y - 14); star(50, y + 16, ice, 1);
    sparkles(t, "d9b8ff", 20, 16, 56, 26, 6);
  }
}
function runActive(t, f) {
  platform(48, 68, 44, 11, "1e2747", "4b5a8a", "93a7dc", 5);
  // The gate, with the road behind it.
  oval(61, 30, 19, 18, ink); rect(42, 30, 39, 36, ink); oval(61, 30, 17, 16, "6b7aa8"); rect(44, 30, 35, 36, "6b7aa8");
  for (let i = 0; i < 9; i++) { const a = Math.PI * i / 8; oval(61 + Math.cos(a) * 15, 30 - Math.sin(a) * 14, 1, 1, "aebbe6"); }
  const open = f < 0 ? 0 : rise(f, 0, 23, 12, 6);
  oval(61, 32, 12, 13, "180f2c"); rect(49, 32, 25, 34, "180f2c");
  oval(61, 33, 11, 12, "ff9d3a", .35 + open / 30); rect(50, 33, 23, 33, "ff9d3a", .35 + open / 30);
  glow(61, 44, 18 + open, "ffd66a", .6 + open / 40);
  for (let i = 0; i < 5; i++) { const r = 3 + (i * 3 + t) % 12; line(61 + Math.cos(i * 1.3 + t / 3) * r, 42 + Math.sin(i * 1.3 + t / 3) * r, 61 + Math.cos(i * 1.3 + t / 3 + .5) * (r + 1), 42 + Math.sin(i * 1.3 + t / 3 + .5) * (r + 1), shine); }
  for (const side of [-1, 1]) { const w = 12 - open; if (w > 1) { const x = side < 0 ? 49 : 74 - w; rect(x, 24, w, 42, "5b3527"); rect(x, 24, w, 1, gold); rect(x + (side < 0 ? w - 2 : 1), 43, 1, 4, gold); for (const y of [30, 55]) rect(x, y, w, 2, ink); } }
  const step = f < 0 ? 0 : rise(f, 3, 22, 15, 8), moving = f >= 3 && f < 22 ? walk[f % 6] : t < 4 ? 0 : 5;
  sprite("guard", 31 + step, 71, 12 + moving, 1.04, 1.5);
  sprite("warden", 14 + step, 72, 12 + (moving === 0 ? 5 : moving === 5 ? 0 : moving), .98, 1.5);
  const x = 40 + step, y = 46; line(x - 3, y + 6, x, y - 3, wood, 2); fire(x + 1, y - 3, t, 7);
}

// The Realms: what a player can do with a Character.
function sheet(t, f) {
  platform(48, 67, 43, 11, "472c2e", "746235", "c9984a", 5);
  const y = 14 + Math.round(wave[t] / 2), drawn = f < 0 ? 8 : Math.min(8, Math.floor(f / 2));
  glow(66, y + 22, 30, "ffd27e", .5);
  rect(47, y - 2, 40, 50, dark); rect(49, y, 36, 46, "e7aa64"); rect(51, y, 32, 46, paper);
  for (const b of [y - 1, y + 45]) { rect(46, b - 1, 42, 4, wood); rect(47, b, 40, 1, gold); }
  oval(58, y + 11, 5, 6, "774659"); oval(58, y + 9, 3, 3, "ffcb89"); rect(53, y + 15, 11, 3, "3d5f8a");
  for (let i = 0; i < 3; i++) rect(67, y + 6 + i * 4, drawn > i ? 13 - i * 2 : 1, 1, wood);
  for (let i = 0; i < 4; i++) { rect(54, y + 22 + i * 6, 26, 3, "d9a866"); rect(54, y + 22 + i * 6, drawn > i + 3 ? [22, 15, 25, 18][i] : 2, 3, [ruby, "3d8fc8", "4ba36a", "8a61c7"][i]); rect(54, y + 22 + i * 6, drawn > i + 3 ? [22, 15, 25, 18][i] : 2, 1, ivory, .6); }
  // The Character turns around once.
  const side = f < 2 || f > 19 ? 0 : [12, 12, 18, 18, 6, 6, 0, 0, 0][Math.floor((f - 2) / 2)] ?? 0;
  oval(27, 68, 13, 3, ink, .6); sprite("warden", 27, 69, side + (t < 4 ? 0 : 5), 1.25, 1.5);
  if (f > 15 && f < 23) { star(82, y + 4, shine, 3); star(50, y + 40, ice, 2); }
  sparkles(t, "fbe871", 10, 24, 32, 30, 4);
}
function advance(t, f) {
  platform(48, 71, 45, 10, "3b2a52", "6c5590", "b99be8", 4);
  const steps = [[20, 62], [40, 52], [60, 42], [80, 32]];
  for (const [i, [x, y]] of steps.entries()) { rect(x - 11, y, 22, 74 - y, ink); rect(x - 10, y, 20, 73 - y, "51406f"); rect(x - 10, y, 20, 3, "a98bd8"); rect(x - 10, y, 20, 1, ivory); for (let j = y + 8; j < 72; j += 7) rect(x - 10, j, 20, 1, "3b2a52"); if (f >= 2 + i * 4 && f < 22) { glow(x, y - 2, 13, shine, .6); rect(x - 10, y, 20, 2, gold); } }
  glow(80, 16, 24, "ffe08a", .6 + (t % 4) / 12);
  const climbing = f < 0 ? 0 : f < 18 ? Math.min(3, f / 5) : Math.max(0, 3 - (f - 18) * .6), i = Math.floor(climbing), part = climbing - i, [x, y] = steps[i], [u, v] = steps[Math.min(3, i + 1)];
  sprite("guard", x + (u - x) * part, y + 2 + (v - y) * part - Math.sin(part * Math.PI) * 5, (f > 17 ? 6 : 12) + (f < 0 ? (t < 4 ? 0 : 5) : part ? walk[f % 6] : 0), .92, 1.55);
  const high = f > 14 && f < 20; star(80, high ? 3 : 13 + wave[t], shine, high ? 2 : 4); if (high) sparkles(t, "ffe8a6", 66, 2, 28, 26, 9);
}
function spellbook(t, f) {
  platform(48, 69, 42, 10, "2b2250", "5a478c", "c692fb", 5);
  poly(ink, 37, 69, 43, 55, 53, 55, 59, 69); poly("51406f", 39, 68, 44, 56, 52, 56, 57, 68); rect(40, 54, 17, 3, gold);
  const y = 46 + Math.round(wave[t] / 2) - rise(f, 0, 23, 4), turning = f >= 2 && f < 18 ? (f - 2) % 8 : 0, power = rise(f, 6, 22, 10, 4);
  glow(48, y - 6, 32 + power, "9b4dff", .8);
  book(48, y, 28, "3a2a8a", turning);
  const a = (f < 0 ? t / 8 : f / 12) * Math.PI * 2;
  for (let i = 0; i < 4; i++) {
    const b = a / (f < 0 ? 4 : 1) + i * Math.PI / 2, x = 48 + Math.cos(b) * (34 - power / 2), v = y - 10 + Math.sin(b) * 9, c = ["ff7435", "5cd8ff", "8bff8a", "ffe08a"][i];
    glow(x, v, 8, c, .7); if (i % 2) { poly(c, x - 3, v, x, v - 4, x + 3, v, x, v + 4); } else { rect(x - 2, v - 3, 2, 7, c); line(x - 2, v - 3, x + 2, v, c); line(x + 2, v, x - 2, v + 3, c); } dot(x, v, "ffffff");
  }
  if (power > 2) { sprite("wisp", 48, y - 4 - power, [0, 1, 2, 3, 4, 5, 0, 1][t], .95, 1.5); line(48, y - 8, 48, y - 12 - power, ice); sparkles(t, "dbeaff", 30, 4, 36, 34, 10); }
  else { star(48, y - 20, ice, 1 + (t % 4 === 1 ? 1 : 0)); sparkles(t, "f4bfff", 24, 12, 48, 30, 6); }
}
function calculator(t, f) {
  platform(48, 68, 43, 11, "2b2347", "574a7e", "9f8be0", 5);
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; dot(48 + Math.cos(a) * 34, 67 + Math.sin(a) * 7, ice, .9); dot(48 + Math.cos(a) * 24, 67 + Math.sin(a) * 5, "d9a6ff", .9); }
  const near = rise(f, 2, 18, 20, 7), flash = f >= 9 && f < 19, turn = (f < 0 ? t / 24 : t / 24 + f / 10) * Math.PI * 2;
  sprite("warden", 20, 68, 12 + (t < 4 ? 0 : 5), 1.1, 1.5); line(25, 50, 34, 43, "7f9bf4", 3); line(25, 50, 34, 43, ivory); glow(35, 42, 9, ice, .85); star(35, 42, "ffffff", 1);
  const cx = 62, cy = 34; glow(cx, cy, 30, "7c5cff", .6);
  for (let i = -24; i <= 24; i++) { const d = Math.round(9 * Math.sqrt(Math.max(0, 1 - i * i / 576))); dot(cx + i, cy + d + i * .25, gold); dot(cx + i, cy - d + i * .25, "a8743a"); dot(cx + d * 1.1 - i * .2, cy + i, shine); dot(cx - d * 1.1 - i * .2, cy + i, "a8743a"); }
  const orbs = ["ff6a3a", "47b9ff", "6fe08a"];
  for (let i = 0; i < 3; i++) { const a = turn + i * 2.1, r = 22 - near, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .7; line(x, y, cx, cy, orbs[i]); glow(x, y, 9, orbs[i], .7); oval(x, y, 4, 4, ink); oval(x, y, 3, 3, orbs[i]); dot(x - 1, y - 1, "ffffff"); }
  if (flash) { glow(cx, cy, 26, "ffffff", .9); star(cx, cy, shine, 7); star(cx + 1, cy + 1, ice, 4); sparkles(t, ice, 42, 10, 40, 46, 12); } else { oval(cx, cy, 4, 4, "3a2a6a"); oval(cx, cy, 2, 2, ice); star(cx, cy, "ffffff", t % 4 === 0 ? 2 : 0); }
  for (let i = 0; i < 3; i++) rect(54 + i * 7, 61 - i % 2, 5, 1, gold);
}

// Spending what a Character has earned, and how an unfinished one is rolled.
function quintessence(t, f) {
  platform(48, 69, 42, 10, "1d3a5c", "3a6f96", "9be8ff", 5);
  const power = rise(f, 1, 22, 16, 6);
  for (let i = 0; i < 20 + power; i++) { const w = Math.round((18 + power / 2) * (1 - i / 44)); rect(48 - w, 68 - i * 3, w * 2, 3, "66e6ff", .09 + power / 260); }
  glow(48, 44, 34, "3fd0ff", .55 + power / 50);
  sprite("warden", 48, 68 - Math.round(power / 2), t < 4 ? 0 : 5, 1.28, 1.5 + power / 40);
  for (let i = 0; i < 5; i++) {
    const a = t / 8 * Math.PI * 2 / 5 + i * Math.PI * 2 / 5 + (f < 0 ? 0 : f / 24 * Math.PI * 4), r = 34 - power, x = 48 + Math.cos(a) * r, y = 40 + Math.sin(a) * r * .5;
    glow(x, y, 8, ice, .7); poly("3fb7e0", x - 3, y, x, y - 5, x + 3, y, x, y + 5); poly("e6ffff", x - 3, y, x, y - 5, x, y + 1); dot(x, y - 2, "ffffff");
  }
  if (power > 11) { star(48, 8, "ffffff", 4); star(31, 22 + wave[t], shine, 2); star(66, 24 - wave[t], shine, 2); }
  sparkles(t, ice, 26, 10, 44, 54, 9);
}
function guided(t, f) {
  platform(48, 68, 43, 11, "33402c", "5f7a3c", "a9c65a", 5);
  poly("b98a52", 38, 80, 44, 62, 53, 62, 60, 80); line(44, 62, 26, 58, "b98a52", 3); line(53, 62, 78, 58, "b98a52", 3);
  rect(47, 18, 4, 48, ink); rect(48, 18, 2, 48, wood); oval(49, 17, 3, 2, gold);
  const lit = f < 4 || f > 21 ? -1 : f < 9 ? 0 : f < 14 ? 2 : 1;
  for (const [i, [y, side, c]] of [[23, 1, "b26937"], [32, -1, "a0592f"], [41, 1, "8f4d2b"]].entries()) {
    const x = side > 0 ? 51 : 46, n = side > 0 ? 20 : 15, on = i === lit; if (on) glow(x + side * n / 2, y + 3, 17, shine, .9);
    poly(ink, x, y - 1, x + side * n, y - 1, x + side * (n + 6), y + 3, x + side * n, y + 8, x, y + 8); poly(on ? "ffcf6a" : c, x, y, x + side * (n - 1), y, x + side * (n + 4), y + 3, x + side * (n - 1), y + 7, x, y + 7);
    for (let j = 0; j < (side > 0 ? 3 : 2); j++) rect(x + side * (4 + j * 5) - (side < 0 ? 3 : 0), y + 3, 4, 1, on ? "7a3c12" : gold);
  }
  sprite("warden", 14, 69, (lit === 1 ? 6 : 12) + (t < 4 ? 0 : 5), 1.02, 1.5);
  sprite("fox", 74, 72, (t < 4 ? 6 : 11), .86, 1.35);
  // A compass in the hand finds its way.
  const a = f < 0 ? wave[t] * .12 - 1.2 : f < 16 ? f * .9 : -.3; glow(26, 50, 12, shine, .5); oval(26, 50, 6, 6, ink); oval(26, 50, 5, 5, gold); oval(26, 50, 4, 4, ivory); line(26 - Math.cos(a) * 3, 50 - Math.sin(a) * 3, 26, 50, "3d5f8a"); line(26, 50, 26 + Math.cos(a) * 3, 50 + Math.sin(a) * 3, ruby);
  if (f > 15 && f < 22) star(26, 41, shine, 2);
}
function random(t, f) {
  platform(48, 69, 42, 10, "542638", "95633e", "ffc360", 5);
  for (const side of [-1, 1]) { line(48, 38, 48 + side * 20, 70, ink, 5); line(48, 38, 48 + side * 20, 70, wood, 3); line(47, 38, 47 + side * 20, 70, "d98a4a"); }
  const turn = f < 0 ? t / 8 * Math.PI / 4 : Math.PI / 4 * (18 * (1 - (1 - f / 23) ** 3)), r = 27, cx = 48, cy = 36;
  glow(cx, cy, 40, "ffcf6a", .55); oval(cx, cy, r + 2, r + 2, ink); oval(cx, cy, r + 1, r + 1, gold); oval(cx, cy, r - 1, r - 1, dark);
  const wheel = ["d33745", "ffd76a", "3d8fc8", "6fbf5a", "8a4fe0", "ff8a3a", "36b5a2", "f3e5c8"];
  for (let y = -r + 2; y <= r - 2; y++) for (let x = -r + 2; x <= r - 2; x++) { const d = Math.hypot(x, y); if (d > r - 2) continue; const a = ((Math.atan2(y, x) - turn) / (Math.PI / 4) % 8 + 8) % 8, k = Math.floor(a), edge = Math.abs(a - Math.round(a)) * d < .7; dot(cx + x, cy + y, edge ? ink : wheel[k], 1); if (!edge && d > r - 7 && d < r - 5) dot(cx + x, cy + y, "ffffff", .4); }
  for (let i = 0; i < 8; i++) { const a = turn + i * Math.PI / 4; dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r, "ffffff"); oval(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, shine); }
  oval(cx, cy, 6, 6, ink); oval(cx, cy, 5, 5, gold); star(cx, cy, ivory, 2);
  const tick = f >= 0 && f < 20 ? f % 2 : 0; poly(ink, 42 + tick, 2, 56 + tick, 2, 49, 15); poly(ruby, 43 + tick, 3, 54 + tick, 3, 49, 13); line(44 + tick, 3, 49, 12, "ffb0a8");
  if (f > 19 || f < 0 && t === 3) star(49, 15, shine, 3);
  if (f > 17) sparkles(t, "ffe8a6", 16, 6, 66, 30, 12);
}

// What a World's cover shows. "Verdant orbit" is the scene called worlds.
const island = (base, rim, light) => platform(48, 60, 42, 15, base, rim, light, 8);
function worldGolden(t, f) {
  island("7a3c34", "d08a4a", "ffd489"); glow(48, 34, 40, "ffce6a", .45);
  const light = rise(f, 2, 22, 10);
  for (const [x, y, h] of [[62, 57, 27], [44, 58, 18]]) { poly("8f4f3c", x - h, y, x, y - h, x + h, y); poly("f6c06a", x - h, y, x, y - h, x + Math.round(h * .25), y); for (let j = 4; j < h; j += 4) line(x - j, y - h + j, x + Math.round(j * .25), y - h + j, "d9964f"); if (light) { poly("fff3c0", x - 4, y - h + 5, x, y - h, x + 2, y - h + 5); glow(x, y - h, 5 + light, "fff3c0", .9); } }
  for (const [x, y] of [[19, 62], [25, 67], [80, 65]]) { line(x, y, x + 2, y - 14, wood, 2); for (const [u, v] of [[-7, 2], [-5, -3], [1, -5], [7, -2], [8, 3]]) line(x + 2, y - 14, x + 2 + u, y - 14 + v + (t === 3 ? 1 : 0), "4f9a4a", 2); dot(x + 3, y - 12, "b5542f"); }
  oval(34, 68, 9, 3, "2f8fb0"); oval(33, 67, 7, 2, "7fe6f0"); dot(30 + t, 67, "ffffff");
  const x = 84 - ((f < 0 ? t / 2 : 4 + f * 1.6)); sprite("fox", x, 73, 6 + (f < 0 ? 0 : walk[f % 6]), .55, 1.35);
  for (const [a, c] of [[50, ruby], [60, "3d8fc8"]]) { const h = 8 + Math.round(light / 3); poly(c, a - 6, 71, a, 71 - h, a + 6, 71); poly(ivory, a - 2, 71, a, 71 - h + 2, a + 2, 71); dot(a, 70 - h, gold); }
  if (light > 6) { line(62, 30, 90, 8, shine); star(62, 29, "ffffff", 3); }
  for (let i = 0; i < 6; i++) dot((noise(i) * 90 + t * 3) % 92, 50 + noise(i, 2) * 20, "fff1c4", .8);
}
function worldStars(t, f) {
  island("141b4a", "3a4aa0", "8ea8ff"); glow(50, 30, 40, "6f7bff", .5);
  for (let i = 0; i < 9; i++) pine(14 + i * 8, 61 + i % 3 * 3, 9 + noise(i) * 8, (t + i) % 8 === 2 ? 1 : 0, 1);
  // An observatory that opens its roof to the sky.
  const open = rise(f, 0, 22, 9);
  rect(40, 38, 20, 26, ink); rect(41, 38, 18, 25, "8d95cf"); rect(42, 38, 3, 25, "c9d0ff"); rect(54, 38, 4, 25, "5660a0"); rect(38, 62, 24, 3, "5660a0");
  rect(47, 54, 6, 10, ink); rect(48, 55, 4, 9, "ffcf6a"); glow(50, 58, 9, "ffcf6a", .7); for (const x of [44, 54]) rect(x, 44, 2, 4, "ffe9a8");
  oval(50, 38, 12, 9, ink); oval(50, 38, 11, 8, "4b57b5"); rect(38, 38, 25, 9, "8d95cf"); rect(38, 38, 25, 2, gold); oval(46, 34, 4, 3, "98a4f2");
  rect(50 - Math.round(open / 2), 29, 1 + open, 9, "0b0f30"); if (open > 2) { line(50, 36, 50 + open, 30 - open, ink, 5); line(50, 36, 50 + open, 30 - open, gold, 3); glow(50 + open, 30 - open, 8, ice, .9); }
  const marks = [[16, 20], [26, 10], [38, 17], [52, 6], [66, 13], [80, 8]];
  for (const [i, [x, y]] of marks.entries()) { star(x, y, "e6efff", i % 3 === t % 3 ? 1 : 0); if (i && f > 5 + i * 2 && f < 23) line(...marks[i - 1], x, y, "9fd8ff"); }
  if (f < 0 ? t > 4 : f > 17) { const s = f < 0 ? t - 4 : f - 17; line(70 - s * 9, 18 + s * 4, 82 - s * 9, 13 + s * 4, "fff6cf"); star(70 - s * 9, 18 + s * 4, "ffffff", 1); }
  for (let i = 0; i < 6; i++) dot(12 + noise(i) * 72, 58 + noise(i, 2) * 12, (i + t) % 3 ? "62ffd0" : "ffffff");
}
function worldRuins(t, f) {
  island("2b3b38", "5f7a68", "a9c2a2"); glow(48, 36, 36, "cfe8dc", .32);
  const mend = rise(f, 2, 22, 30, 7), stone = (x, y, w, h, a = 1) => { rect(x, y, w, h, "7d8c86", a); rect(x, y, 2, h, "b8c4b4", a); rect(x + w - 2, y, 2, h, "57665f", a); for (let j = y + 6; j < y + h; j += 7) rect(x, j, w, 1, "57665f", a); };
  for (const [x, h] of [[20, 14], [34, 31], [58, 24], [73, 33]]) {
    stone(x, 64 - h, 8, h); rect(x - 2, 62, 12, 3, "8b9a92"); if (mend) stone(x, 64 - h - Math.min(mend, 36 - h), 8, Math.min(mend, 36 - h), .55);
    rect(x - 2, 63 - h, 12, 3, "4f8a55"); rect(x - 1, 62 - h, 9, 1, "79b86a"); for (const [u, n] of [[-1, 9], [1, 5], [4, 7], [7, 12], [8, 4]]) for (let j = 0; j < Math.min(n, h - 4); j++) dot(x + u + (j % 4 === 3 ? 1 : 0), 66 - h + j, j % 3 ? "4f8a55" : "9fd07a");
  }
  if (mend > 20) { rect(17, 24, 67, 5, "b8c4b4", .6); poly("dcebe4", 15, 24, 50, 10, 86, 24); glow(50, 20, 18, "dffcf0", .7); }
  rect(40, 66, 14, 5, "7d8c86"); rect(41, 66, 11, 2, "b8c4b4"); rect(62, 70, 9, 4, "66766f");
  sprite("wisp", 50 + (f < 0 ? wave[t] : Math.round(Math.sin(f / 23 * Math.PI * 2) * 20)), 52 - Math.round(mend / 5) + wave[(t + 2) % 8] / 2, [0, 1, 2, 3, 4, 5, 0, 1][t], .8, 1.4);
  for (const x of [13, 30, 84]) { pine(x, 70, 8 + x % 5, t === 3 ? 1 : 0, 0); } for (let i = 0; i < 9; i++) dot(14 + noise(i) * 70, 66 + noise(i, 2) * 8, i % 2 ? "ffd8e8" : "9fd07a");
  sparkles(t, "dffcf0", 18, 16, 62, 44, 7);
}
function age(t, f) {
  platform(48, 70, 42, 9, "33402c", "5f7a3c", "a9c65a", 5);
  // One ruin becomes a city and falls again while the sand runs.
  const s = f < 0 ? .25 : Math.min(1, f / 11) - Math.max(0, (f - 15) / 9), city = (x, w, h, c) => { const n = Math.max(3, Math.round(h * Math.max(.18, s))); rect(x, 68 - n, w, n, "d8c9a4"); rect(x + w - 2, 68 - n, 2, n, "97835f"); for (let j = 70 - n; j < 64; j += 5) rect(x + 2, j, 2, 2, s > .5 ? shine : "6b5a44"); if (s > .6) poly(c, x - 2, 68 - n, x + w / 2, 60 - n, x + w + 1, 68 - n); };
  for (const [x, w, h, c] of [[10, 8, 24, "3d8fc8"], [20, 9, 15, ruby], [67, 9, 18, ruby], [78, 8, 27, "3d8fc8"]]) city(x, w, h, c);
  const y = 12; glow(48, 38, 32, "ffd27e", .6);
  for (const b of [y, y + 50]) { rect(31, b, 35, 5, ink); rect(32, b, 33, 4, wood); rect(32, b, 33, 1, gold); } for (const x of [33, 61]) { rect(x, y + 4, 3, 47, ink); rect(x, y + 4, 2, 47, "c87938"); }
  poly("dff6ff", 37, y + 5, 60, y + 5, 50, y + 27, 60, y + 49, 37, y + 49, 47, y + 27); poly("8fb7d0", 39, y + 6, 58, y + 6, 49, y + 26, 58, y + 48, 39, y + 48, 48, y + 26);
  const left = f < 0 ? 7 - t / 4 : Math.max(0, 16 - f * .8), fallen = 17 - left;
  for (let j = 0; j < 18; j++) { const w = Math.round(8 * (1 - j / 20)); if (j >= 18 - left) rect(48 - w, y + 7 + j, w * 2 + 1, 1, "ffcf6a"); } for (let j = 0; j < fallen; j++) { const w = Math.round(9 - j * .45); rect(48 - w, y + 48 - j, w * 2 + 1, 1, j > fallen - 2 ? shine : "f0b04a"); }
  for (let j = (t % 2); j < 22; j += 2) dot(48, y + 25 + j, shine); line(41, y + 8, 45, y + 18, "ffffff");
  if (f > 9 && f < 16) { star(14, 34, shine, 2); star(82, 30, shine, 2); }
}
function calendar(t, f) {
  platform(48, 68, 43, 11, "3b3350", "7a6a8a", "e0c890", 5);
  const a = (f < 0 ? -2.1 + t / 60 : -2.1 + f / 23 * Math.PI * 2), sun = [48 + Math.cos(a) * 35, 40 + Math.sin(a) * 27], moon = [48 - Math.cos(a) * 35, 40 - Math.sin(a) * 27];
  for (let i = 0; i < 60; i++) { const b = i / 60 * Math.PI * 2; dot(48 + Math.cos(b) * 35, 40 + Math.sin(b) * 27, "ffe08a", i % 5 ? .3 : .9); }
  const day = sun[1] < 40; glow(48, 40, 34, day ? "ffcf6a" : "8a9bff", .5);
  if (sun[1] < 62) { glow(...sun, 18, "ffb02a", .9); oval(...sun, 7, 7, "ff9d2a"); oval(...sun, 6, 6, "ffd75a"); oval(sun[0] - 1, sun[1] - 1, 4, 4, "fff6c0"); for (let i = 0; i < 8; i++) { const b = i * Math.PI / 4 + t / 12; line(sun[0] + Math.cos(b) * 9, sun[1] + Math.sin(b) * 9, sun[0] + Math.cos(b) * 11, sun[1] + Math.sin(b) * 11, shine); } }
  if (moon[1] < 62) { glow(...moon, 15, "b9c8ff", .7); oval(...moon, 6, 6, "e6ecff"); oval(moon[0] + 3, moon[1] - 1, 5, 5, "3a3f6e"); }
  // Standing stones, one for each season, and a shadow that moves.
  oval(48, 67, 22, 5, "574a63"); for (const [x, h, c] of [[24, 22, "8bd06a"], [38, 28, "ffcf6a"], [56, 28, "ff8a3a"], [70, 22, "9fd8ff"]]) { rect(x - 5, 68 - h, 11, h, ink); rect(x - 4, 69 - h, 9, h - 1, "9a90a6"); rect(x - 4, 69 - h, 2, h - 1, "cfc6d6"); poly(c, x - 2, 76 - h, x, 73 - h, x + 2, 76 - h, x, 79 - h); if (f >= 0 && Math.floor(f / 6) === [24, 38, 56, 70].indexOf(x)) { glow(x, 76 - h, 12, c, 1); star(x, 76 - h, "ffffff", 2); } }
  line(48, 70, 48 - Math.cos(a) * 17, 70 + 3, "2b2238", 2);
}
function npc(t, f) {
  platform(48, 68, 43, 11, dark, "6b3a30", "b26937", 5);
  rect(34, 20, 28, 47, ink); rect(36, 22, 24, 45, "7a4630"); for (let i = 0; i < 4; i++) rect(36 + i * 6, 22, 1, 45, dark); rect(36, 30, 24, 2, "3a2a2a"); rect(36, 52, 24, 2, "3a2a2a"); oval(56, 44, 1, 1, gold); rect(33, 19, 30, 3, "c87938");
  rect(42, 4, 15, 11, ink); rect(43, 5, 13, 9, wood); rect(47, 7, 5, 5, gold); rect(52, 8, 2, 3, gold); rect(47, 6, 5, 1, ivory); line(48, 15, 48, 19, ink);
  glow(48, 40, 32, "ffb347", .4); const wavea = f > 3 && f < 20;
  sprite("guard", 31, 69, (wavea ? 12 : 0) + (t < 4 ? 0 : 5), 1.15, 1.6);
  sprite("warden", 67 - rise(f, 0, 23, 6), 70, 6 + (f > 0 && f < 6 || f > 17 ? walk[f % 6] : t < 4 ? 0 : 5), 1.1, 1.5);
  if (f < 0 ? t > 2 : f < 12) bubble(40, 11, t, f >= 0 && f > 6); if (f > 9 && f < 22) bubble(76, 14, t, false);
  const y = 46 - (wavea ? 6 : 0); rect(40, y, 6, 7, "b96926"); rect(41, y + 1, 2, 5, "f9b634"); rect(39, y - 2, 8, 3, ivory); rect(46, y + 1, 2, 4, "d39646");
  crate(78, 66, 13); rect(8, 48, 2, 20, ink); rect(8, 48, 1, 20, wood); lamp(8, 44, t);
}

/** Card picture → its backdrop and what moves on it. The names are the file names in public/dashboard. */
export const scenes = {
  prepare: ["admin", prepare], "quick-start": ["tavern", quickStart], chronicle: ["heavens", chronicle], "run-active": ["hall", runActive],
  sheet: ["realms", sheet], advance: ["commons", advance], spellbook: ["heavens", spellbook], calculator: ["hall", calculator],
  quintessence: ["stars", quintessence], guided: ["worlds", guided], random: ["shop", random],
  "world-golden": ["golden", worldGolden], "world-stars": ["stars", worldStars], "world-ruins": ["mist", worldRuins],
  age: ["mist", age], calendar: ["heavens", calendar], npc: ["tavern", npc],
};
