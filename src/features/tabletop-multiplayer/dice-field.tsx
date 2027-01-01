"use client";
import {useState} from "react";
import {useLive} from "./connection";

/** 00 is 100, as on the dice. */
const read=(text:string)=>/^(?:\d{1,2}|100)$/.test(text.trim())?Number(text)||100:undefined;
// Whoever threw their own dice once most likely does so again.
let own=false;

/** Real dice: null while the site throws, otherwise what someone typed in. Where the G.O.D. wants the site to throw, there is nothing to choose.
 * `confirmable` is false for a roll that counts at once, so the G.O.D. couldn't confirm it first. */
export function useDice(confirmable=true){
  const policy=useLive()?.policy??"allow",[typed,type]=useState<string|null>(own?"":null);
  const offered=policy==="allow"||policy==="confirm"&&confirmable,text=offered?typed:null;
  return {offered,waits:policy==="confirm",typed:text,type:(next:string|null)=>{own=next!==null;type(next);},
    dice:text===null?undefined:read(text),missing:text!==null&&read(text)===undefined};
}
/** The choice between the site's dice and someone's own. */
export function DiceField({dice:{offered,waits,typed,type}}:{dice:ReturnType<typeof useDice>}){
  return offered&&<div className="stt-dice">
    <label><input type="checkbox" checked={typed!==null} onChange={e=>type(e.target.checked?"":null)}/> I throw my own dice</label>
    {typed!==null&&<label className="st-field">What did you roll?<input className="st-control" inputMode="numeric" autoComplete="off" placeholder="1 to 100 (00 is 100)" value={typed} onChange={e=>type(e.target.value)}/>
      {waits&&<small>The G.O.D. confirms it before it counts.</small>}</label>}
  </div>;
}
