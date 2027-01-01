import "server-only";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { authorize, ensure, one, rows, type Tx } from "@/features/tabletop-session/authority";
import { plan, prepare, type Manifest, type Source } from "./install";
import { documentSchema, duplicate, factsSchema, id, playerPreview, type Draft, type Fact } from "./model";
import { choices, fingerprint, fromPrep, readPrep, type Pictures } from "./sources";

const version = { id: z.uuid(), revision: id }, title = z.string().trim().min(1).max(150), stamp = z.string().length(64);
const operation = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("library") }),
  z.strictObject({ op: z.literal("prep"), session: id.optional() }),
  z.strictObject({ op: z.literal("import"), session: id.optional(), chosen: z.array(z.string().max(80)).min(1).max(300), stamp, title }),
  z.strictObject({ op: z.literal("open"), ...version }),
  z.strictObject({ op: z.literal("save"), existing: z.strictObject(version).optional(), separate: z.boolean().optional(), draft: documentSchema }),
  z.strictObject({ op: z.literal("archive"), ...version, archived: z.boolean() }),
  z.strictObject({ op: z.literal("delete"), ...version, confirm: z.literal(true) }),
  z.strictObject({ op: z.literal("duplicate"), ...version, title }),
  z.strictObject({ op: z.literal("preview"), ...version }),
  z.strictObject({ op: z.literal("review"), ...version }),
  z.strictObject({ op: z.literal("apply"), ...version, request: z.uuid(), stamp, links: z.record(z.uuid(), id).default({}), again: z.boolean(), confirm: z.literal(true) }),
  z.strictObject({ op: z.literal("guide"), session: id }),
  z.strictObject({ op: z.literal("facts"), session: id, version: id, facts: factsSchema }),
]);
const request = z.strictObject({ campaign: id, action: operation });
type Version = { id: string; revision: number };

/** One of their own adventures, held until this is done. An older version only opens to be saved separately. */
async function load(tx: Tx, user: string, at: Version, { archived = false, older = false } = {}): Promise<Source> {
  const [found] = await rows<{ document: unknown; newest: number; archived: boolean }>(tx, sql`select v.document,a.revision newest,a.archived from tabletop_adventure a
    join tabletop_adventure_revision v on v.adventure=a.id and v.revision=${at.revision} where a.id=${at.id} and a.owner=${user} for update of a`);
  ensure(found, "This adventure isn't in your library.");
  ensure(older || found.newest === at.revision && found.archived === archived, "This adventure was changed in another tab. Reopen it, or save your edits as a separate copy.");
  return { id: at.id, revision: at.revision, document: documentSchema.parse(found.document) };
}

const picturesOf = async (tx: Tx, adventure: string): Promise<Pictures> => Object.fromEntries(
  (await rows<{ hash: string; artwork: string }>(tx, sql`select hash,artwork from tabletop_adventure_picture where adventure=${adventure}`)).map(p => [p.hash, p.artwork]));

/** Adds a version. `pictures` holds the artwork a new adventure brings along. */
async function save(tx: Tx, user: string, draft: Draft, existing?: Version, pictures: Pictures = {}): Promise<Source> {
  const document = documentSchema.parse(draft), at = { id: existing?.id ?? crypto.randomUUID(), revision: (existing?.revision ?? 0) + 1 };
  if (existing) await one(tx, sql`update tabletop_adventure set title=${document.title},revision=${at.revision},updated_at=now() where id=${at.id} and owner=${user} and revision=${existing.revision} returning id`);
  else await tx.execute(sql`insert into tabletop_adventure(id,owner,title,revision) values(${at.id},${user},${document.title},1)`);
  await tx.execute(sql`insert into tabletop_adventure_revision(adventure,revision,document) values(${at.id},${at.revision},${JSON.stringify(document)}::jsonb)`);
  const shown = [...new Set(document.scenes.flatMap(s => s.cards).flatMap(card => card.image ?? []))];
  ensure(shown.length <= 40, "An adventure can hold up to 40 handout pictures.");
  for (const hash of shown) if (pictures[hash]) await tx.execute(sql`insert into tabletop_adventure_picture(adventure,hash,artwork) values(${at.id},${hash},${pictures[hash]}) on conflict do nothing`);
  const kept = shown.length ? await rows(tx, sql`select 1 from tabletop_adventure_picture where adventure=${at.id} and hash=any(${sql.param(shown)}::text[])`) : [];
  ensure(kept.length === shown.length, "A handout picture is missing. Create the handout from Prep again.");
  return { ...at, document };
}

export type Instance = { session: number; title: string; version: number; revision: number };
export type Guide = Instance & { facts: Fact[]; matches: Manifest["matches"]; scenes: Manifest["scenes"]; plan: Draft };

/** Everything the Adventures page does. Only the Campaign's G.O.D. gets in, and only their own adventures are found. */
export async function adventureCommand(user: string, input: unknown) {
  const parsed = request.safeParse(input);
  ensure(parsed.success, parsed.error?.issues.find(issue => issue.code === "custom")?.message ?? "Something is missing or too long. Check the titles, facts and numbers, then try again.");
  const { campaign, action } = parsed.data;
  return db.transaction(async tx => {
    const c = await authorize(tx, { user, campaign }, "owner", !["library", "prep", "guide"].includes(action.op));
    switch (action.op) {
      case "library": return {
        kind: "library" as const, choices: await choices(tx, c),
        adventures: await rows<Version & { title: string; archived: boolean; scenes: number; used: boolean }>(tx, sql`
          select a.id,a.title,a.revision,a.archived,jsonb_array_length(v.document->'scenes') scenes,exists(select 1 from tabletop_adventure_instance i where i.adventure=a.id) used
          from tabletop_adventure a join tabletop_adventure_revision v on v.adventure=a.id and v.revision=a.revision where a.owner=${user} order by a.updated_at desc,a.id`),
        campaigns: await rows<{ id: number; name: string }>(tx, sql`select id,name from campaign where created_by_user_id=${user} and archived_at is null order by name,id`),
        sessions: await rows<{ id: number; title: string }>(tx, sql`select id,title from campaign_session where campaign_id=${campaign} order by sequence_number desc`),
        prepared: await rows<Instance>(tx, sql`select i.session_id session,s.title,i.version,i.revision from tabletop_adventure_instance i join campaign_session s on s.id=i.session_id
          join tabletop_adventure a on a.id=i.adventure where i.campaign_id=${campaign} and a.owner=${user} order by s.sequence_number desc`),
      };
      case "prep": {
        const { entries } = await readPrep(tx, { ...c, session: action.session });
        return { kind: "prep" as const, entries, stamp: fingerprint(entries) };
      }
      case "import": {
        const { entries, pictures } = await readPrep(tx, { ...c, session: action.session });
        ensure(action.stamp === fingerprint(entries), "Your Prep changed in the meantime. Look through it again.");
        const chosen = entries.filter(entry => action.chosen.includes(entry.key));
        ensure(chosen.length === action.chosen.length, "Choose each entry once.");
        return { kind: "open" as const, saved: await save(tx, user, fromPrep(action.title, chosen), undefined, pictures) };
      }
      case "open": return { kind: "open" as const, saved: await load(tx, user, action) };
      case "save": {
        const { existing, separate, draft } = action;
        if (!existing) return { kind: "open" as const, saved: await save(tx, user, draft) };
        await load(tx, user, existing, { older: separate });
        return { kind: "open" as const, saved: separate ? await save(tx, user, duplicate(draft, draft.title), undefined, await picturesOf(tx, existing.id)) : await save(tx, user, draft, existing) };
      }
      case "duplicate": {
        const { document } = await load(tx, user, action);
        return { kind: "open" as const, saved: await save(tx, user, duplicate(document, action.title), undefined, await picturesOf(tx, action.id)) };
      }
      case "archive":
        await load(tx, user, action, { archived: !action.archived });
        await tx.execute(sql`update tabletop_adventure set archived=${action.archived},updated_at=now() where id=${action.id}`);
        return { kind: "done" as const };
      case "delete":
        await load(tx, user, action, { archived: true });
        ensure(!(await rows(tx, sql`select 1 from tabletop_adventure_instance where adventure=${action.id} limit 1`)).length, "A Session was prepared from this adventure, so it stays in the archive.");
        await tx.execute(sql`delete from tabletop_adventure where id=${action.id}`);
        return { kind: "done" as const };
      case "preview": return { kind: "preview" as const, preview: playerPreview((await load(tx, user, action)).document) };
      case "review": return { kind: "review" as const, review: await plan(tx, c, await load(tx, user, action)) };
      case "apply": {
        const source = await load(tx, user, action);
        return { kind: "applied" as const, session: await prepare(tx, c, source, await picturesOf(tx, source.id), action) };
      }
      case "guide": {
        const { manifest, ...guide } = await one<Instance & { facts: Fact[]; manifest: Manifest; plan: Draft }>(tx, sql`
          select i.session_id session,s.title,i.version,i.revision,i.facts,i.manifest,v.document plan from tabletop_adventure_instance i
          join campaign_session s on s.id=i.session_id join tabletop_adventure a on a.id=i.adventure join tabletop_adventure_revision v on v.adventure=a.id and v.revision=i.revision
          where i.campaign_id=${campaign} and i.session_id=${action.session} and a.owner=${user}`);
        return { kind: "guide" as const, guide: { ...guide, matches: manifest.matches, scenes: manifest.scenes } satisfies Guide };
      }
      case "facts": {
        const [now] = await rows<{ facts: Fact[]; version: number }>(tx, sql`select i.facts,i.version from tabletop_adventure_instance i join tabletop_adventure a on a.id=i.adventure
          where i.campaign_id=${campaign} and i.session_id=${action.session} and a.owner=${user} for update of i`);
        ensure(now, "This Session wasn't prepared from one of your adventures.");
        ensure(now.version === action.version, "These facts were changed in another tab. Open them again.");
        // Only the values are this Campaign's own.
        ensure(action.facts.length === now.facts.length && action.facts.every((fact, i) => fact.id === now.facts[i].id && fact.name === now.facts[i].name && typeof fact.value === typeof now.facts[i].value), "Only the values of these facts can change here.");
        await tx.execute(sql`update tabletop_adventure_instance set facts=${JSON.stringify(action.facts)}::jsonb,version=version+1 where session_id=${action.session}`);
        return { kind: "facts" as const, version: now.version + 1 };
      }
    }
  });
}
export type Answer = Awaited<ReturnType<typeof adventureCommand>>;
export type Action = z.input<typeof operation>;
export type Library = Extract<Answer, { kind: "library" }>;
export type Review = Extract<Answer, { kind: "review" }>["review"];
