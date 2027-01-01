"use client";
import {Task} from "@/features/tabletop-session/controls";
import type {AtTable} from "@/features/tabletop-session/commands";
import type {BattleView} from "./read";

type Table=Extract<BattleView,{kind:"battle"}>;
/** Rolls that don't count yet. The G.O.D. confirms what players threw with their own dice, and can put any of them right. */
export function FightRolls({scope,refresh,table}:{scope:AtTable;refresh:()=>void;table:Table}){
  const waiting=table.rolls.filter(r=>r.waits),others=table.rolls.filter(r=>!r.waits);
  const order=(roll:number,more={})=>({kind:"battle",token:table.token,order:{op:"roll",roll,...more}});
  const line=(r:Table["rolls"][number])=>r.name+" · "+r.label+" · rolled "+r.total+" · "+r.how;
  const correct=(r:Table["rolls"][number])=><Task scope={scope} after={refresh} submit="Correct this roll"
    action={f=>order(r.roll,{total:Number(f.get("total"))||100,reason:f.get("reason")})}>
    <p>They need {r.needed} or higher.</p>
    <label className="st-field">What the dice showed<input className="st-control" type="number" name="total" min={0} max={100} step={1} required/><small>00 is 100.</small></label>
    <label className="st-field">Reason for the record<input className="st-control" required name="reason" maxLength={500}/></label></Task>;
  if(!table.setup)return waiting.map(r=><p key={r.roll} role="status">Your own roll of {r.total} for {r.label} waits for the G.O.D.</p>);
  return <>
    {waiting.map(r=><div key={r.roll} role="status"><strong>{line(r)}</strong><p>Thrown with their own dice.</p>
      <Task scope={scope} after={refresh} submit={"Confirm the "+r.total} action={order(r.roll)}/>
      <details><summary>Correct it</summary>{correct(r)}</details></div>)}
    {!!others.length&&<details><summary>Correct a roll that doesn&rsquo;t count yet</summary>
      <p>For a roll that was typed in wrong, or dice thrown at the table. It counts as soon as the action is resolved.</p>
      {others.map(r=><details key={r.roll}><summary>{line(r)}</summary>{correct(r)}</details>)}</details>}
  </>;
}
