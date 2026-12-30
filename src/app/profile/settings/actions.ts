"use server";

import { requireSession } from "@/lib/server-access";
import { act, text, type ActionResult } from "@/platform/action";
import { requireMember } from "@/platform/authority/access";
import { removePortrait, saveMotion, saveProfile, signOutOthers } from "@/platform/community/profile";

const SETTINGS = "/profile/settings";
export async function saveDetails(_: ActionResult | null, form: FormData) {
  return act(async () => {
    await saveProfile((await requireMember()).id, { name: text(form, "name"), bio: text(form, "bio"), showBadge: form.get("badge") === "on" });
    return "Your profile is saved.";
  }, SETTINGS, "/profile", "/access", "/commons/people");
}
export async function clearPortrait() {
  return act(async () => { await removePortrait((await requireMember()).id); return "Your portrait was removed."; }, SETTINGS, "/commons/people");
}
export async function chooseMotion(_: ActionResult | null, form: FormData) {
  return act(async () => { await saveMotion((await requireMember()).id, form.get("motion")); return "Saved."; }, SETTINGS, "/access");
}
export async function endOthers() {
  return act(async () => {
    const member = await requireMember(), { session } = await requireSession(), ended = await signOutOthers(member.id, session.id);
    return ended ? "Your other devices are signed out." : "You weren’t signed in anywhere else.";
  }, SETTINGS);
}
