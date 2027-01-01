"use client";

import { useEffect, useRef, useState } from "react";
import { artworkApi } from "@/features/worlds/artwork-client";
import type { AppearanceTarget } from "./appearance-target";
import { appearanceUrl, savedImage, type AppearanceResource } from "./appearance-client";
import { knownArtwork } from "./present-look";
import { spriteAppearanceReferences, spriteReferenceKey, type ResolvedSpriteArtwork, type SpriteReference } from "./sprite-appearance";
import type { SpriteDye } from "./sprite-dyes";
import { libraryImage, type LibraryAsset } from "./sprite-library-chooser";

type Document = AppearanceResource["document"];

/** Everything a look refers to, apart from its picture. */
function references(document: Document): SpriteReference[] {
  if (!document) return [];
  if ("primary" in document) return [...document.primary ? spriteAppearanceReferences(document.primary) : [], ...document.forms.flatMap(form => spriteAppearanceReferences(form.artwork))];
  if ("looks" in document) return [...document.looks.flatMap(({ look }) => spriteAppearanceReferences(look)), ...document.library ?? [], ...document.forms.flatMap(form => form.defaultArtwork ?? [])];
  return [];
}

/** What somebody is changing about a look, and every piece of artwork it needs. */
export function useAppearanceDraft({ actorId, subject, version, start, also = [] }: { actorId: string; subject: AppearanceTarget; version?: string; /** What an untouched look begins with. */ start: (resource: AppearanceResource) => Document; /** Looks that aren't part of the draft, but are shown too. */ also?: readonly SpriteReference[] }) {
  const [data, setData] = useState<AppearanceResource>(), [draft, setDraft] = useState<Document>(null), [additional, setAdditional] = useState<readonly ResolvedSpriteArtwork[]>([]);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const url = appearanceUrl(subject), loaded = useRef<string>(undefined), begin = useRef(start);
  useEffect(() => { begin.current = start; }, [start]);
  useEffect(() => {
    let active = true;
    const scope = `${actorId}:${url}`;
    void artworkApi<AppearanceResource>(actorId, url).then(value => {
      if (!active) return;
      // Gear can change while somebody works on a look. Then only what is worn and held is taken over.
      if (loaded.current === scope) return setData(current => current && current.revision === value.revision ? { ...current, equipped: value.equipped } : current);
      loaded.current = scope;
      setData(value); setDraft(begin.current(value));
    }, failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [actorId, url, version]);

  const assets = knownArtwork([...data?.assets ?? [], ...data?.looks ?? [], ...data?.standard?.assets ?? [], ...data?.forms.flatMap(form => form.suggested ?? []) ?? [], ...additional]);
  const missing = data ? [...new Set([...references(draft), ...also].map(spriteReferenceKey))].filter(key => !assets.has(key)).join(",") : "";
  useEffect(() => {
    if (!missing) return;
    let active = true;
    void Promise.allSettled(missing.split(",").map(key => {
      const [collection, collectionVersion, asset, assetVersion] = key.split(":");
      return artworkApi<LibraryAsset>(actorId, `/api/appearances/library?${new URLSearchParams({ collection, collectionVersion, asset, assetVersion })}`);
    })).then(results => {
      const found = results.flatMap(result => result.status === "fulfilled" ? [result.value, ...result.value.pictures ?? []] : []);
      if (active && found.length) setAdditional(known => [...known, ...found]);
    });
    return () => { active = false; };
  }, [actorId, missing]);

  const saved = new Set(data?.assets.map(asset => spriteReferenceKey(asset.ref))), original = data ? start(data) : null;
  return {
    data, draft, setDraft, assets, busy, error, notice, setNotice,
    remember: (pieces: readonly ResolvedSpriteArtwork[]) => setAdditional(known => [...known, ...pieces]),
    image: (ref: SpriteReference, dye?: SpriteDye) => data && saved.has(spriteReferenceKey(ref)) ? savedImage(subject, data.revision, ref, dye) : libraryImage(ref, dye),
    changed: JSON.stringify(draft) !== JSON.stringify(original),
    reset() { setDraft(original); setError(""); setNotice("Restored the saved look."); },
    async save() {
      if (!data || busy) return;
      setBusy(true); setError(""); setNotice("");
      try {
        await artworkApi(actorId, url, "POST", { revision: data.revision, document: draft });
        const updated = await artworkApi<AppearanceResource>(actorId, url);
        setData(updated); setDraft(begin.current(updated)); setNotice("Appearance saved.");
      } catch (failure) { setError(failure instanceof Error ? failure.message : "Appearance could not be saved."); }
      finally { setBusy(false); }
    },
  };
}
export type AppearanceDraft = ReturnType<typeof useAppearanceDraft>;
