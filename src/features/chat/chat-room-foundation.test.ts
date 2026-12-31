import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { chatRoomScope } from "@/db/chat-schema";

const root = process.cwd();

function source(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

const schema = source("src/db/chat-schema.ts");

test("the current room enum and membership schema define the complete room model", () => {
  assert.deepEqual(chatRoomScope.enumValues, ["global", "campaign", "direct"]);
  for (const contract of [
    '"chat_room_member"',
    'primaryKey({ columns: [table.roomId, table.userId] })',
    'index("chat_room_member_user_room_idx").on(table.userId, table.roomId)',
    'onDelete: "cascade"',
    "members: many(chatRoomMember)",
    "chatRoomMemberRelations",
  ]) assert.ok(schema.includes(contract), `Missing room-membership schema contract: ${contract}`);
});

test("Campaign creation and rename synchronize only the shared general-room identity inside transactions", () => {
  const creation = source("src/app/heavens/campaigns/new/actions.ts");
  const editing = source("src/app/heavens/campaigns/actions.ts");
  for (const action of [creation, editing]) {
    assert.match(action, /db\.transaction\(async \(tx\) =>/);
    assert.match(action, /synchronizeCampaignGeneralChatRoomInTransaction\(tx/);
  }
  assert.doesNotMatch(creation, /campaign-.*-general|Campaign Chat|Private Conversation/);
  assert.doesNotMatch(editing, /campaign-.*-general|Campaign Chat|Private Conversation/);
});
