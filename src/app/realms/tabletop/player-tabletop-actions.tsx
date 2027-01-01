"use client";
import { useIntent } from "@/features/tabletop-multiplayer/connection";
import { useLive, useStamp } from "@/features/tabletop-multiplayer/connection";
import { policyLabel, rollReachLabel, type RollReach } from "@/features/tabletop-multiplayer/model";
import { Viewers } from "@/features/tabletop-multiplayer/panel";

import { parsePhysicalPercentileInput } from "@/features/tabletop-operations/roll-runtime";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";

import { ItemUseDialog } from "@/app/characters/item-use-dialog";
import { SpellCastDialog } from "@/app/characters/spell-cast-dialog";
import type { SpellCastSourceRequest } from "@/features/characters/character-spell-runtime";
import type { PlayerTabletopOwnedItem } from "@/features/tabletop-operations/player-tabletop-console";

import { recordPlayerTabletopFreeRoll } from "./actions";
import { executeTabletopItemUse, executeTabletopSpellUse, requestTabletopSourceUse } from "@/app/tabletop/source-use-actions";
import type { ReadySpell } from "@/features/tabletop-spells/model";
import { stableSourceUseJson, type TabletopSourceUse } from "@/features/tabletop-operations/source-use";
import styles from "./player-tabletop.module.css";

function idempotencyKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function PlayerTabletopDice({
  characterId,
  enabled,
}: {
  characterId: number;
  enabled: boolean;
}) {
  const router = useRouter();
  const live=useLive();
  const stamp=useStamp();
  const [method, setMethod] = useState<"random" | "entered">("random");
  const [enteredTotal, setEnteredTotal] = useState("");
  const [wanted, setReach] = useState<RollReach>("table");
  const [viewers, setViewers] = useState<number[]>([]);
  const policy = live?.rolls.mode ?? "choose";
  const reach: RollReach = policy === "choose" ? wanted : policy;
  const others = live?.people.filter(({ id }) => id !== characterId) ?? [];
  const [label, setLabel] = useState("General percentile Roll");
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [busy, startTransition] = useTransition();

  const retry = useRef<{payload:string;key:string} | null>(null);
  const submitting = useRef(false);
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current=true;
    setMessage(null);
    startTransition(async () => {
      try {
        const chosen = reach === "people" ? viewers.filter((id) => others.some((person) => person.id === id)) : [];
        if (reach === "people" && !chosen.length) throw new Error("Choose who may see this roll.");
        const details = { method, visibility: reach === "table" ? "table" as const : "private" as const, viewers: chosen, enteredTotal: method === "entered" ? parsePhysicalPercentileInput(enteredTotal) : null, label };
        const payload = JSON.stringify([characterId,details]);
        if (retry.current?.payload !== payload) retry.current={payload,key:idempotencyKey()};
        const result = await recordPlayerTabletopFreeRoll(characterId,{...details,idempotencyKey:retry.current.key},stamp);
        retry.current=null;
        if(result.status==="refused"){
          setMessage({error:true,text:result.message});
          router.refresh();
          return;
        }
        setMessage({error:result.status==="declined",text:result.status==="recorded" ? `Roll recorded: ${result.resultTotal}.` :
          result.status==="pending"?"Awaiting G.O.D. confirmation.":"The physical entry was declined."});
        setEnteredTotal("");
        router.refresh();
      } catch (error) {
        setMessage({error:true,text:error instanceof Error ? error.message : "The Roll could not be recorded."});
      } finally {
        submitting.current=false;
      }
    });
  }

  return <form className={styles.diceForm} onSubmit={submit}>
    <div className={styles.formGrid}>
      <label className="st-field"><span>Method</span><select className="st-control" value={method} onChange={(event) => setMethod(event.target.value as "random" | "entered")}><option value="random">Website Roll</option><option value="entered" disabled={live?.policy==="website"}>Physical result</option></select></label>
      <label className="st-field"><span>Who sees it</span><select className="st-control" value={reach} disabled={policy !== "choose"} onChange={(event) => setReach(event.target.value as RollReach)}>{(["table", "private", "people"] as const).map((option) => <option key={option} value={option}>{rollReachLabel[option]}</option>)}</select></label>
      <label className={`st-field ${styles.wideField}`}><span>Label</span><input className="st-control" value={label} maxLength={160} onChange={(event) => setLabel(event.target.value)} /></label>
      {method === "entered" ? <label className="st-field"><span>Physical Roll (1–100)</span><input className="st-control" inputMode="numeric" pattern="[0-9]{1,3}" maxLength={3} required type="text" value={enteredTotal} onChange={(event) => setEnteredTotal(event.target.value)} /></label> : null}
    </div>
    {reach === "people" ? <Viewers people={others} selected={viewers} onChange={setViewers} /> : null}
    {live && <p>{policyLabel[live.policy]}{policy === "choose" ? "" : ` · The G.O.D. decides who sees rolls in this Session`}</p>}
    <p className={styles.helpText}>A general Roll is logged as free and is not linked to a Called Check, action, target, or consequence.</p>
    <button className="st-button is-primary" type="submit" disabled={busy || !enabled || (method === "entered" && (!enteredTotal || live?.policy==="website"))}>{busy ? "Recording…" : "Roll percentile"}</button>
    {!enabled ? <p className={styles.notice}>This Character must be rostered in an active Session before a Roll can be recorded.</p> : null}
    {message ? <p className={message.error ? styles.error : styles.notice} role={message.error ? "alert" : "status"}>{message.text}</p> : null}
  </form>;
}

function useRulingRequest(sessionId: number | null) {
  const sendLive=useIntent();
  const router = useRouter();
  const [intent, setIntent] = useState("");
  const [message, setMessage] = useState("");
  const retry = useRef<{ signature: string; key: string } | null>(null);
  async function submit(source: TabletopSourceUse) {
    if (sessionId === null) throw new Error("Join an active Session to request a G.O.D. ruling.");
    const signature = stableSourceUseJson({ sessionId, source, intent });
    if (retry.current?.signature !== signature) retry.current = { signature, key: crypto.randomUUID() };
    const id = await sendLive("requestTabletopSourceUse", requestTabletopSourceUse, { sessionId, source, intent, idempotencyKey: retry.current.key });
    retry.current = null;
    setIntent("");
    setMessage(`Request #${id} sent to G.O.D. No resources spent.`);
    router.refresh();
    return null;
  }
  const field = <label className="st-field"><span>Intent / circumstances</span><textarea className="st-control" maxLength={2000} rows={3} value={intent} onChange={(event) => setIntent(event.target.value)} /></label>;
  return { submit, field, message };
}

export function PlayerTabletopItemUse({
  characterId,
  item,
  disabled,
  sessionId,
}: {
  characterId: number;
  item: PlayerTabletopOwnedItem;
  disabled: boolean;
  sessionId: number | null;
}) {
  const sendLive=useIntent();
  const router = useRouter();
  const ruling = useRulingRequest(sessionId);
  return <><ItemUseDialog
    sourceCharacterId={characterId}
    itemId={item.itemId}
    itemInstanceId={item.instanceId}
    itemName={item.name}
    activationLabel={item.requiresGodRuling ? "Request use" : item.runtimeProfile.activationLabel}
    disabled={disabled || (item.requiresGodRuling && sessionId === null)}
    executeUse={item.requiresGodRuling ? (request) => ruling.submit({ kind: "item", request }) : (request)=>sendLive("executeTabletopItemUse", executeTabletopItemUse, request)}
    confirmationLabel={item.requiresGodRuling ? "Request G.O.D. ruling" : undefined}
    confirmationContent={item.requiresGodRuling ? ruling.field : undefined}
    onComplete={() => router.refresh()}
  />{ruling.message ? <p role="status">{ruling.message}</p> : null}</>;
}

/** The Spell that the Spell calculator has ready. */
export function PlayerReadySpellUse({ characterId, ready, sessionId }: { characterId: number; ready: ReadySpell; sessionId: number | null }) {
  const source = useMemo(() => ({ kind: "table" as const, tableSpellId: ready.id }), [ready.id]);
  return <PlayerTabletopSpellUse characterId={characterId} source={source} label={ready.spell.name} requiresGodRuling={ready.asks} sessionId={sessionId} className="st-button is-primary"/>;
}

export function PlayerTabletopSpellUse({
  characterId,
  source,
  label,
  requiresGodRuling,
  sessionId,
  className,
}: {
  characterId: number;
  source: SpellCastSourceRequest;
  label: string;
  requiresGodRuling: boolean;
  sessionId: number | null;
  className?: string;
}) {
  const sendLive=useIntent();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ruling = useRulingRequest(sessionId);
  return <>
    <button type="button" className={className} disabled={requiresGodRuling && sessionId === null} onClick={() => setOpen(true)}>{requiresGodRuling ? "Request" : "Use"} {label}</button>
    {ruling.message ? <p role="status">{ruling.message}</p> : null}
    {open ? <SpellCastDialog
      casterCharacterId={characterId}
      source={source}
      executeCast={requiresGodRuling ? (request) => ruling.submit({ kind: "spell", request }) : (request)=>sendLive("executeTabletopSpellUse", executeTabletopSpellUse, request)}
      confirmationLabel={requiresGodRuling ? "Request G.O.D. ruling" : undefined}
      confirmationContent={requiresGodRuling ? ruling.field : undefined}
      onClose={() => setOpen(false)}
      onCast={() => router.refresh()}
    /> : null}
  </>;
}
