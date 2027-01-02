import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { planScene, resourceScene } from "@/platform/membership/scenes";
import { worldScene } from "@/features/worlds/world-scene";

const source = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? source(path.join(folder, entry.name)) : /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path.join(folder, entry.name)] : []);
const drawn = (name: string) => existsSync(path.join("public/dashboard", name + ".webp"));

test("every moving picture a card asks for has been drawn", () => {
  const asked = source("src").filter(file => !/tabletop-multiplayer/.test(file)).flatMap(file => [...readFileSync(file, "utf8").matchAll(/\b(?:data-)?scene(?:=|: )"([a-z]+(?:-[a-z]+)*)"/g)].map(match => `${match[1]} in ${file}`));
  assert.ok(asked.length > 40);
  assert.deepEqual(asked.filter(one => !drawn(one.split(" ")[0])), []);
  const chosen = [...["primary", "secondary", "info", "muted", "anything"].map(worldScene), ...["player", "god", "creator", "ascendant", "made-later"].map(planScene), ...Object.values(resourceScene)];
  assert.deepEqual(chosen.filter(name => !drawn(name)), []);
});
