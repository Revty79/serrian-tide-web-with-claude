"use client";
import {useState} from "react";
import {Prompt} from "@/features/tabletop-session/controls";
import {MODIFIER_ROLL_TARGETS} from "@/features/mechanical-effects/models";
import {isRollChange,lastingChanges,type LastingChange} from "./lasting-changes";
import type {Order} from "./model";
import type {Lasting} from "./lasting";

const names:Partial<Record<LastingChange,string>>={damage:"Damage they deal",soak:"Soak",initiative:"Initiative each Round",movement:"Movement, in feet per point",
  STR:"Strength",DEX:"Dexterity",CON:"Constitution",INT:"Intelligence",WIS:"Wisdom",CHR:"Charisma",note:"Something else, in words"};
/** One line for what is on someone: whose Spell it is, what it does and how long it goes on. */
export const lastingLine=({name,from,about,left}:Omit<Lasting,"actor">)=>[from,name===from?"":name,about,left].filter(Boolean).join(" · ");

export function lastingFrom(f:FormData):Pick<Extract<Order,{op:"affect"}>,"name"|"what"|"amount"|"note"|"lasts"|"times">{
  const text=(key:string)=>String(f.get(key)??"").trim();
  const what=text("what") as LastingChange,lasts=text("lasts") as "scene";
  return {name:text("name"),what,lasts,times:f.has("times")?Number(text("times")):undefined,
    ...what==="note"?{note:text("note")}:{amount:(text("way")==="less"?-1:1)*Number(text("amount"))}};
}

export function LastingFields({name="",note=""}:{name?:string;note?:string}){
  const [what,change]=useState<LastingChange>("attack");
  const [lasts,last]=useState("combat-rounds");
  const counted=lasts.startsWith("combat-");
  return <>
    {note&&<p>{note}</p>}
    <Prompt label="What is it called?" name="name" limit={120} initial={name.slice(0,120)} required/>
    <label className="st-field">What it changes<select name="what" className="st-control" value={what} onChange={e=>change(e.target.value as LastingChange)}>
      {lastingChanges.map(key=><option key={key} value={key}>{isRollChange(key)?MODIFIER_ROLL_TARGETS[key]:names[key]}</option>)}</select></label>
    {what==="note"?<><Prompt label="What it does" name="note" multi limit={600} initial={note.slice(0,600)} required/>
      <small>The table sees it, and you apply it yourself.</small></>:<div className="tb-line">
      <label className="st-field">Better or worse<select name="way" className="st-control"><option value="more">Bonus (+)</option><option value="less">Penalty (−)</option></select></label>
      <label className="st-field">{isRollChange(what)?"How many percent":"How much"}<input name="amount" type="number" min={1} max={1000} step={1} className="st-control" required/></label></div>}
    <div className="tb-line">
      <label className="st-field">How long<select name="lasts" className="st-control" value={lasts} onChange={e=>last(e.target.value)}>
        <option value="combat-rounds">Rounds</option><option value="combat-steps">Initiative steps</option><option value="scene">Until the Scene ends</option><option value="until-removed">Until it is taken off</option></select></label>
      {counted&&<label className="st-field">How many<input name="times" type="number" min={1} max={1000} step={1} defaultValue={1} className="st-control" required/></label>}</div>
  </>;
}
