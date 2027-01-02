"use server";

import { db } from "@/db";
import { act, type ActionResult } from "@/platform/action";
import { Refused, requireMember } from "@/platform/authority/access";
import { recordEvent } from "@/platform/authority/history";
import { sendEmail, sendsEmail } from "@/platform/email";
import { addDodgeSkill, removeDodgeSkill } from "@/platform/system/dodge-skills";
import { setArmorLayers } from "@/platform/system/armor-layers";
import { type LibraryPicks, publishLibraries } from "@/platform/system/libraries";
import { backUpNow } from "@/platform/system/service";
import { correctSpellAmounts, correctSpellBonuses, setSpellGrowth, setSpellSides } from "@/platform/system/spell-amounts";
import { setVenoms } from "@/platform/system/venoms";
import { applyWeaponSheet } from "@/platform/system/weapon-sheet";

export async function startBackup() {
  return act(async () => {
    const member = await requireMember("admin.enter");
    if (!member.roles.includes("admin")) throw new Refused("Only administrators can back up the site.");
    const name = await backUpNow();
    await recordEvent(db, { actorId: member.id, action: "system.backup-created", subject: name });
    return "The backup is complete.";
  }, "/admin/system");
}

/** Shows whether the key and the sender work, which a lost password never tells. */
export async function testEmail() {
  return act(async () => {
    const member = await requireMember("admin.enter");
    if (!member.roles.includes("admin") || !sendsEmail()) throw new Refused("Only administrators can test the email, once it is set up.");
    try { await sendEmail({ to: member.email, subject: "Serrian Tide can send email", lines: ["This is the test you asked for in Admin. Members can get a link by email when they lose their password."] }); }
    catch (error) { console.error(error); throw new Refused(error instanceof Error && error.message.startsWith("Resend") ? error.message : "Resend can’t be reached. Check this server’s connection."); }
    return "Sent to the address of your account. It can take a minute.";
  });
}

export async function correctSpells() {
  return act(async () => {
    const corrected = await correctSpellAmounts(await requireMember("admin.enter"));
    return `${corrected} ${corrected === 1 ? "Spell is" : "Spells are"} corrected.`;
  }, "/admin/system");
}

export async function correctBonuses() {
  return act(async () => {
    const corrected = await correctSpellBonuses(await requireMember("admin.enter"));
    return `${corrected} ${corrected === 1 ? "Spell gives" : "Spells give"} what the text says.`;
  }, "/admin/system");
}

export async function sideSpells() {
  return act(async () => {
    const set = await setSpellSides(await requireMember("admin.enter"));
    return `${set} ${set === 1 ? "Spell now tells" : "Spells now tell"} allies from enemies.`;
  }, "/admin/system");
}

export async function growSpells() {
  return act(async () => {
    const set = await setSpellGrowth(await requireMember("admin.enter"));
    return `${set} ${set === 1 ? "Spell now gets" : "Spells now get"} stronger with the caster.`;
  }, "/admin/system");
}

export async function letVenomsWork() {
  return act(async () => `The venom of these Creatures now works by itself: ${(await setVenoms(await requireMember("admin.enter"))).join(", ")}.`, "/admin/system");
}

export async function correctWeapons() {
  return act(async () => {
    const corrected = await applyWeaponSheet(await requireMember("admin.enter"));
    return `${corrected} ${corrected === 1 ? "weapon or armor now has its" : "weapons and armors now have their"} new numbers.`;
  }, "/admin/system");
}

export async function saveArmorLayers(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const set = await setArmorLayers(await requireMember("admin.enter"), new Map([...form].flatMap(([name, value]) => name.startsWith("layer-") ? [[Number(name.slice(6)), String(value)] as const] : [])));
    return `${set} ${set === 1 ? "piece" : "pieces"} of armor saved.`;
  }, "/admin/system");
}

export async function chooseDodgeSkill(_: ActionResult | null, form: FormData) {
  return act(async () => `${await addDodgeSkill(await requireMember("admin.enter"), Number(form.get("skill")))} now counts for Dodge.`, "/admin/system");
}

export async function dropDodgeSkill(_: ActionResult | null, form: FormData) {
  return act(async () => `${await removeDodgeSkill(await requireMember("admin.enter"), Number(form.get("id")))} no longer counts for Dodge.`, "/admin/system");
}

export async function markOfficial(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const member = await requireMember("admin.enter");
    let picks: LibraryPicks;
    try { picks = JSON.parse(String(form.get("picks") ?? "")); } catch { throw new Refused("That list isn’t readable. Reload this page and tick them again."); }
    const marked = await publishLibraries(member, picks);
    return marked ? `${marked.toLocaleString("en-US")} ${marked === 1 ? "record is" : "records are"} now official, and visible to everyone who can use the libraries.` : "Those were already official.";
  }, "/admin/system", "/admin");
}
