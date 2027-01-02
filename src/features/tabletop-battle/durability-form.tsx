"use client";
import {useEffect,useState} from "react";
import {Prompt,Task} from "@/features/tabletop-session/controls";
import type {AtTable} from "@/features/tabletop-session/commands";
import {durabilityText} from "@/features/durability/rules";
import type {BattleView} from "./read";
import {reviewAction} from "./actions";

type Table=Extract<BattleView,{kind:"battle"}>;
type Pieces=Extract<Awaited<ReturnType<typeof reviewAction>>,{kind:"pieces"}>["pieces"];

/** Shots that were a critical failure: the G.O.D. says what each one cost the weapon. */
export function Strains({table,scope,refresh}:{table:Table;scope:AtTable;refresh:()=>void}){
  return table.strains?.map(s=><Task key={s.id} scope={scope} after={refresh} submit="Record it"
    action={f=>({kind:"battle",token:table.token,order:{op:"strain",id:s.id,amount:Number(f.get("amount"))}})}>
    <strong>{table.participants.find(a=>a.id===s.actor)?.name} · {s.name} · critical failure</strong>
    <label className="st-field">Durability it loses<input className="st-control" name="amount" type="number" min={0} max={100000} step={1} defaultValue={s.usual} required/></label>
    <small>A shot usually costs it {s.usual}.</small>
  </Task>);
}

/** Sets what one of their weapons or pieces of armor has left. */
export function DurabilityForm({scope,actor,token,refresh}:{scope:AtTable;actor:number;token?:string;refresh:()=>void}){
  const [pieces,show]=useState<Pieces>();
  const [error,warn]=useState("");
  const [key,choose]=useState("");
  useEffect(()=>{
    let gone=false;
    reviewAction({...scope,actor,token,pieces:true}).then(r=>{if(!gone){if(r.kind==="pieces")show(r.pieces);else warn(r.kind==="error"?r.message:"Check their equipment and try again.");}},
      ()=>{if(!gone)warn("Reconnect and try again.");});
    return ()=>{gone=true;};
    // The form opens once for one state of the table. A new state opens a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[actor,token]);
  if(!pieces)return <p role={error?"alert":"status"}>{error||"Reading their equipment…"}</p>;
  if(!pieces.length)return <p>Nothing they have wears out.</p>;
  const piece=pieces.find(p=>p.key===key);
  return <Task scope={scope} after={refresh} submit="Set Durability" disabled={!piece} action={f=>({kind:"battle",token,order:{op:"durability",actor,item:piece?.item,instance:piece?.instance??null,left:Number(f.get("left")),reason:String(f.get("reason")??"").trim()}})}>
    <label className="st-field">What<select className="st-control" value={key} onChange={e=>choose(e.target.value)} required>
      <option value="">Choose a weapon or a piece of armor</option>
      {pieces.map(p=><option key={p.key} value={p.key}>{p.name} · {durabilityText(p)}{p.state==="inactive"?" · packed":""}</option>)}</select></label>
    {piece&&<label className="st-field" key={key}>Durability it has now<input className="st-control" name="left" type="number" min={0} max={piece.of} step={1} defaultValue={piece.left} required/></label>}
    {piece&&<small>{piece.of} is as good as new. At 0 it is broken.</small>}
    <Prompt label="Reason for the record" name="reason" limit={600} required/>
  </Task>;
}
