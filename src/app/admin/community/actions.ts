"use server";

import { act, text, type ActionResult } from "@/platform/action";
import { Refused, requireMember } from "@/platform/authority/access";
import { addRoom, changeRoom } from "@/platform/community/rooms";
import { decideReport, liftRestriction, memberByUsername, restrictMember } from "@/platform/community/service";

const PAGE = "/admin/community";
/** "" is no pause, "lifted" is until someone lifts it, otherwise a number of days. */
function pause(form: FormData) {
  const value = text(form, "pause");
  if (!value) return undefined;
  if (value === "lifted") return null;
  const days = Number(value);
  if (!Number.isInteger(days)) throw new Refused("Choose how long the pause lasts.");
  return days;
}
export async function decide(_: ActionResult | null, form: FormData) {
  return act(async () => decideReport((await requireMember("community.moderate")).id, Number(form.get("report")), { remove: form.get("remove") === "on", note: text(form, "note"), pauseDays: pause(form) }), PAGE);
}
export async function restrict(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const staff = await requireMember("community.restrict"), days = pause(form);
    if (days === undefined) throw new Refused("Choose how long the pause lasts.");
    return restrictMember(staff.id, await memberByUsername(text(form, "username", 100)), days, text(form, "reason"));
  }, PAGE);
}
export async function lift(_: ActionResult | null, form: FormData) {
  return act(async () => { await liftRestriction((await requireMember("community.restrict")).id, Number(form.get("id"))); return "They can post again."; }, PAGE);
}
export async function newRoom(_: ActionResult | null, form: FormData) {
  return act(async () => { await addRoom((await requireMember("community.rooms")).id, text(form, "name"), { board: text(form, "kind") !== "chat", about: text(form, "about") }); return "It’s open in The Commons."; }, PAGE, "/commons");
}
export async function renameRoom(_: ActionResult | null, form: FormData) {
  return act(async () => { await changeRoom((await requireMember("community.rooms")).id, Number(form.get("id")), { name: text(form, "name"), about: text(form, "about") }); return "Saved."; }, PAGE, "/commons");
}
export async function moveRoom(_: ActionResult | null, form: FormData) {
  return act(async () => { await changeRoom((await requireMember("community.rooms")).id, Number(form.get("id")), { earlier: true }); return ""; }, PAGE, "/commons");
}
export async function roomWriters(_: ActionResult | null, form: FormData) {
  const staffOnly = form.get("staffOnly") === "true";
  return act(async () => { await changeRoom((await requireMember("community.rooms")).id, Number(form.get("id")), { staffOnly }); return staffOnly ? "Only staff can write there now. Everyone can read it." : "Everyone can write there."; }, PAGE, "/commons");
}
export async function archiveRoom(_: ActionResult | null, form: FormData) {
  const archived = form.get("archived") === "true";
  return act(async () => { await changeRoom((await requireMember("community.rooms")).id, Number(form.get("id")), { archived }); return archived ? "The room is archived. People can still read it." : "The room is open again."; }, PAGE, "/commons");
}
