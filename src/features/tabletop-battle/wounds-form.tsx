"use client";
import {useEffect,useState} from "react";
import {DAMAGE_TYPES} from "@/features/damage-types/damage-types";
import {Prompt,Task} from "@/features/tabletop-session/controls";
import type {AtTable} from "@/features/tabletop-session/commands";
import {reviewAction} from "./actions";

type Wounds=Extract<Awaited<ReturnType<typeof reviewAction>>,{kind:"wounds"}>;
const left=(damage:number,maximum:number|null)=>maximum===null?damage+" damage":maximum-damage+" of "+maximum;

/** Hurts someone without an attack, or gives them Health back. Creatures of a fight have no sheet, so this is also where their wounds can be read. */
export function WoundsForm({scope,actor,token,refresh,what}:{scope:AtTable;actor:number;token?:string;refresh:()=>void;what:"injure"|"mend"}){
  const [body,show]=useState<Wounds>();
  const [error,warn]=useState("");
  const [whole,all]=useState(true);
  useEffect(()=>{
    let gone=false;
    reviewAction({...scope,actor,token,wounds:true}).then(r=>{if(!gone){if(r.kind==="wounds")show(r);else warn(r.kind==="error"?r.message:"Check their Health and try again.");}},
      ()=>{if(!gone)warn("Reconnect and try again.");});
    return ()=>{gone=true;};
    // The form opens once for one state of the table. A new state opens a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[actor,token]);
  if(!body)return <p role={error?"alert":"status"}>{error||"Reading their Health…"}</p>;
  const value=(f:FormData,key:string)=>String(f.get(key)??"").trim();
  return <Task scope={scope} after={refresh} submit={what==="injure"?"Hurt them":"Heal them"} action={f=>({kind:"battle",token,order:{op:what,actor,reason:value(f,"reason"),
    ...what==="injure"?{name:value(f,"name"),amount:Number(f.get("amount")),type:value(f,"type")||undefined,location:value(f,"location")===""?undefined:Number(f.get("location")),protected:f.has("protected"),partly:value(f,"partly")===""?undefined:Number(f.get("partly"))}:
      whole?{way:"full-body"}:{amount:Number(f.get("amount")),...value(f,"part").startsWith("part:")?{way:"part",part:value(f,"part").slice(5)}:{way:value(f,"part")}}}})}>
    <p>{body.damage?"Health · "+left(body.damage,body.maximum):"Not hurt."}</p>
    {!!body.damage&&<ul className="tb-wounds">{body.parts.filter(p=>p.damage>0).map(p=><li key={p.key}>{p.name} · {left(p.damage,p.maximum)}</li>)}</ul>}
    {what==="injure"?<>
      <Prompt label="What happens to them?" name="name" limit={120} required/>
      <div className="tb-line">
        <label className="st-field">Damage<input name="amount" type="number" min={0} step="any" className="st-control" required/></label>
        <label className="st-field">Kind of damage<select name="type" className="st-control"><option value="">None of these</option>{DAMAGE_TYPES.filter(t=>t!=="Poison").map(t=><option key={t}>{t}</option>)}</select></label></div>
      <label className="st-field">Where<select name="location" className="st-control"><option value="">Every part of the body</option>
        {body.places.map(p=><option key={p.number} value={p.number}>{p.name}</option>)}</select></label>
      <label><input type="checkbox" name="protected" defaultChecked/> Armor and everything else that protects them counts</label>
      <label className="st-field">What gets through where armor covers only some of a part<input name="partly" type="number" min={0} step="any" className="st-control" placeholder="Only if the site asks for it"/></label>
      <small>For a venom, use Poison. Damage to every part takes this much from each of them.</small>
    </>:<>
      <label><input type="checkbox" checked={whole} onChange={e=>all(e.target.checked)}/> All their Health</label>
      {!whole&&<div className="tb-line">
        <label className="st-field">Healing<input name="amount" type="number" min={0} step="any" className="st-control" required/></label>
        <label className="st-field">Where<select name="part" className="st-control"><option value="moves-on">Where they need it most, and the rest moves on</option><option value="full-body">Every injured part</option>
          {body.parts.filter(p=>p.damage>0).map(p=><option key={p.key} value={"part:"+p.key}>{p.name}</option>)}</select></label></div>}
    </>}
    <Prompt label="Reason for the record" name="reason" limit={600} required/>
  </Task>;
}
