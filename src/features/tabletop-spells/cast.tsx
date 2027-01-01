"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SpellCastDialog } from "@/app/characters/spell-cast-dialog";
import type { ReadySpell } from "./model";

/** The G.O.D. casts for someone outside a fight, as from their sheet. */
export function CastReadySpell({ ready, characterId, after }: { ready: ReadySpell; characterId: number; after: () => void }) {
  const router = useRouter(), [open, show] = useState(false);
  const source = useMemo(() => ({ kind: "table" as const, tableSpellId: ready.id }), [ready.id]);
  return <><button type="button" className="st-button is-primary" onClick={() => show(true)}>Use {ready.spell.name}</button>
    {open && <SpellCastDialog casterCharacterId={characterId} source={source} onClose={() => show(false)} onCast={() => { router.refresh(); after(); }}/>}</>;
}
