"use client";
import {useRouter} from "next/navigation";
import {Task} from "@/features/tabletop-session/controls";
import type {AtTable} from "@/features/tabletop-session/commands";
import {useLive} from "./connection";

type Roll=NonNullable<ReturnType<typeof useLive>>["again"][number];
const words=({total,how}:Roll["first"])=>total+" · "+how;

/** Rolls that don't count yet: throw one again for 1 Quintessence, then choose which of the two counts. */
export function SecondRolls({scope,refresh}:{scope:AtTable;refresh?:()=>void}){
  const again=useLive()?.again,router=useRouter();
  const after=()=>{router.refresh();refresh?.();};
  return !!again?.length&&<section className="stt-flow">{again.map(r=>{
    const title=(scope.player?"":r.name+" · ")+r.label+" · "+r.first.needed+" or higher";
    const choices=r.second&&<div className="ct-actions">{(["first","second"] as const).map(keep=><Task key={keep} scope={scope} guard={false} after={after}
      action={{kind:"keepRoll",roll:r.roll,revision:r.revision,keep}} submit={"Keep "+words(r[keep]!)}/>)}</div>;
    if(r.theirs)return <details key={r.roll}><summary>{r.name} is choosing between two rolls</summary><p>{title}</p><p>If they have gone, you can choose for them.</p>{choices}</details>;
    return <div key={r.roll} role="status"><strong>{title}</strong>{choices?<><p>Choose which roll counts.</p>{choices}</>:
      <><p>Rolled {words(r.first)}</p><Task scope={scope} guard={false} after={after} action={{kind:"reroll",roll:r.roll,revision:r.revision}} submit="Roll again for 1 Quintessence"/>
        <small>{scope.player?"You have ":r.name+" has "}{r.quintessence}. You then choose which of the two rolls counts.</small></>}</div>;
  })}</section>;
}
