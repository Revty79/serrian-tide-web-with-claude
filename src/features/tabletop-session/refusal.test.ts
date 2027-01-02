import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { ensure, inWords, Refusal, refused, told } from "./refusal";

const fails = (error: unknown) => async () => { throw error; };

test("the G.O.D. reads what a service refuses, in its own words", async () => {
  await assert.rejects(inWords(fails(new Error("Resolve the pending action first."))), error => error instanceof Refusal && error.message === "Resolve the pending action first.");
  const own = new Refusal("Choose a target.");
  await assert.rejects(inWords(fails(own)), error => error === own);
  assert.equal(await inWords(async () => 4), 4);
});

test("a fault of the site never reaches the screen", async t => {
  const logged = t.mock.method(console, "error", () => {});
  const faults = [new TypeError("x is undefined"), new RangeError("too deep"), Object.assign(new Error("duplicate key"), { code: "23505" }),
    Object.assign(new Error("Failed query: select …"), { query: "select …" }), z.int().safeParse("one").error!, "text"];
  for (const fault of faults) {
    assert.throws(() => refused(fault), error => error === fault);
    await assert.rejects(inWords(fails(fault)), error => error === fault);
    assert.equal(told(fault, "It didn't work."), "It didn't work.");
  }
  assert.equal(logged.mock.callCount(), faults.length);
  assert.equal(told(new Refusal("Choose a target."), "It didn't work."), "Choose a target.");
  assert.equal(logged.mock.callCount(), faults.length);
  assert.throws(() => ensure(false, "No."), Refusal);
});
