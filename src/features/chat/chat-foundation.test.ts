import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { join } from "node:path";

import {
  chatMessageStatus,
  chatRoomScope,
} from "@/db/chat-schema";

const root = process.cwd();

function source(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

const schema = source("src/db/chat-schema.ts");
const config = source("drizzle.config.ts");

test("current Crossroads room scope extends the historical foundation with direct rooms", () => {
  assert.deepEqual(chatRoomScope.enumValues, ["global", "campaign", "direct"]);
  assert.deepEqual(chatMessageStatus.enumValues, ["active", "deleted"]);
});

test("chat schema defines the contracted room and message relations", () => {
  for (const name of [
    "chatRoomRelations",
    "chatMessageRelations",
    "campaign: one(campaign",
    "messages: many(chatMessage)",
    "room: one(chatRoom",
    "author: one(user",
    "deletedBy: one(user",
    "chatMessageAuthor",
    "chatMessageDeletedBy",
  ]) {
    assert.ok(schema.includes(name), `Missing schema relation contract: ${name}`);
  }
});
