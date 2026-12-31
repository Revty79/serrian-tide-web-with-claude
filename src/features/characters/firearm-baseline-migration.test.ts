import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

type FirearmCanon = {
  schemaVersion: number;
  sourceSystem: string;
  recordCount: number;
  records: Array<{
    name: string;
    definition: string;
    parentName: string;
  }>;
};

const root = process.cwd();
const canon = JSON.parse(
  readFileSync(
    path.resolve(
      root,
      "data",
      "canon",
      "serrian-tide-firearm-skills-canon.json",
    ),
    "utf8",
  ),
) as FirearmCanon;

test("the Firearm Skill branch is exact", () => {
  assert.equal(canon.schemaVersion, 1);
  assert.equal(canon.sourceSystem, "serrian-tide-core");
  assert.equal(canon.recordCount, 5);
  assert.equal(canon.records.length, 5);

  assert.equal(
    canon.records.filter(({ parentName }) => parentName === "Firearm Mastery")
      .length,
    4,
  );
});
