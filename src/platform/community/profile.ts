import "server-only";
import { and, eq, gt, inArray, isNull, lte, ne, or, sql } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { db } from "@/db";
import { session as authSession, user } from "@/db/auth-schema";
import { memberPortrait, memberProfile } from "@/db/administration-schema";
import { membershipPlan, membershipTerm } from "@/db/membership-schema";
import { publishLiveSessionRevocationInTransaction } from "@/features/authorization/live-session-revocation";
import type { MotionChoice } from "@/platform/ui/motion";
import { Refused } from "../authority/core";
import { blockBetween } from "./rules";

export const PORTRAIT_LIMIT = 8_000_000;
const details = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(60, "Use 60 characters or fewer for your name.").regex(/^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u, "Your name has characters that can’t be shown."),
  bio: z.string().trim().max(500, "Use 500 characters or fewer for your bio."),
  showBadge: z.boolean(),
});

export async function profileOf(userId: string) {
  const [[profile], [portrait], [{ devices }]] = await Promise.all([
    db.select().from(memberProfile).where(eq(memberProfile.userId, userId)),
    db.select({ updatedAt: memberPortrait.updatedAt }).from(memberPortrait).where(eq(memberPortrait.userId, userId)),
    db.select({ devices: sql<number>`count(*)::int` }).from(authSession).where(and(eq(authSession.userId, userId), gt(authSession.expiresAt, new Date()))),
  ]);
  return { bio: profile?.bio ?? "", showBadge: profile?.showBadge ?? true, motion: choiceOf(profile), portrait: portrait?.updatedAt.getTime() ?? null, devices };
}
export async function saveProfile(userId: string, input: unknown) {
  const { name, bio, showBadge } = details.parse(input);
  await db.transaction(async tx => {
    await tx.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, userId));
    await tx.insert(memberProfile).values({ userId, bio, showBadge }).onConflictDoUpdate({ target: memberProfile.userId, set: { bio, showBadge, updatedAt: new Date() } });
  });
}

const choiceOf = (profile?: { animations: boolean; reducedMotion: boolean }): MotionChoice => profile?.reducedMotion ? "less" : profile?.animations === false ? "still" : "device";
export async function motionOf(userId: string) {
  return choiceOf((await db.select({ animations: memberProfile.animations, reducedMotion: memberProfile.reducedMotion }).from(memberProfile).where(eq(memberProfile.userId, userId)))[0]);
}
export async function saveMotion(userId: string, input: unknown) {
  const choice = z.enum(["device", "still", "less"], "Choose how much the site moves.").parse(input);
  const values = { animations: choice === "device", reducedMotion: choice === "less" };
  await db.insert(memberProfile).values({ userId, ...values }).onConflictDoUpdate({ target: memberProfile.userId, set: { ...values, updatedAt: new Date() } });
}

export async function savePortrait(userId: string, file: Buffer) {
  if (!file.length || file.length > PORTRAIT_LIMIT) throw new Refused("Choose a picture smaller than 8 MB.");
  const image = await sharp(file, { limitInputPixels: 40_000_000 }).rotate().resize(320, 320, { fit: "cover" }).webp({ quality: 82 }).toBuffer().catch(() => { throw new Refused("That picture couldn’t be read. Use PNG, JPEG or WebP."); });
  await db.insert(memberPortrait).values({ userId, image }).onConflictDoUpdate({ target: memberPortrait.userId, set: { image, updatedAt: new Date() } });
}
export const removePortrait = (userId: string) => db.delete(memberPortrait).where(eq(memberPortrait.userId, userId));
/** Null when there is none, or when either person blocked the other. */
export async function readPortrait(readerId: string, userId: string) {
  if (readerId !== userId && await blockBetween(db, readerId, userId)) return null;
  return (await db.select({ image: memberPortrait.image }).from(memberPortrait).where(eq(memberPortrait.userId, userId)))[0]?.image ?? null;
}

/** Ends every other sign-in and leaves this one alone. */
export function signOutOthers(userId: string, sessionId: string) {
  return db.transaction(async tx => {
    const gone = await tx.delete(authSession).where(and(eq(authSession.userId, userId), ne(authSession.id, sessionId))).returning({ id: authSession.id });
    if (gone.length) await publishLiveSessionRevocationInTransaction(tx, userId);
    return gone.length;
  });
}

export type Card = { bio: string; badge: string | null; portrait: number | null };
/** What members see beside each other's names. */
export async function cardsOf(userIds: string[]): Promise<Map<string, Card>> {
  if (!userIds.length) return new Map();
  const now = new Date(), [profiles, portraits, terms] = await Promise.all([
    db.select({ id: memberProfile.userId, bio: memberProfile.bio, showBadge: memberProfile.showBadge }).from(memberProfile).where(inArray(memberProfile.userId, userIds)),
    db.select({ id: memberPortrait.userId, updatedAt: memberPortrait.updatedAt }).from(memberPortrait).where(inArray(memberPortrait.userId, userIds)),
    db.select({ id: membershipTerm.userId, name: membershipPlan.name, position: membershipPlan.position }).from(membershipTerm).innerJoin(membershipPlan, eq(membershipPlan.id, membershipTerm.planId))
      .where(and(inArray(membershipTerm.userId, userIds), isNull(membershipTerm.closedAt), lte(membershipTerm.startsAt, now), or(isNull(membershipTerm.endsAt), gt(membershipTerm.endsAt, now)))).orderBy(membershipPlan.position),
  ]);
  return new Map(userIds.map(id => {
    const profile = profiles.find(row => row.id === id);
    return [id, {
      bio: profile?.bio ?? "", portrait: portraits.find(row => row.id === id)?.updatedAt.getTime() ?? null,
      badge: profile?.showBadge === false ? null : terms.filter(row => row.id === id).at(-1)?.name ?? null,
    }];
  }));
}
