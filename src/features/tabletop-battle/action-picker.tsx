"use client";
import {useEffect,useRef,useState} from "react";
import {Task} from "@/features/tabletop-session/controls";
import type {AtTable} from "@/features/tabletop-session/commands";
import type {BattleView} from "./read";
import type {Area,Picked,Review} from "./state";
import type {Selection} from "./model";
import {describeDelay,type Delay} from "./delay";
import type {Planner} from "./planner";
import {adjusted,directed,reached,type Grid,type Spot} from "./area";
import {reviewAction} from "./actions";
import type {CastingTerms} from "@/features/spell-construction/casting-terms";
import type {AimPoint} from "@/features/tabletop-operations/called-shot";
import {LastingFields,lastingFrom} from "./lasting-form";
import {stepVector} from "@/features/tabletop-map/travel";
import {DiceField,useDice} from "@/features/tabletop-multiplayer/dice-field";

type Table=Extract<BattleView,{kind:"battle"}>;
type Result=Awaited<ReturnType<typeof reviewAction>>;
const groupLabel=(g:{label:string})=>g.label==="AoE container"?"Affected area":g.label==="Target container"?"Choose a target":g.label;
type Source=Extract<Result,{kind:"options"}>["options"][number];

export const points=(n:number)=>n+(n===1?" hit point":" hit points");
const sides={ally:"ally",enemy:"enemy",neutral:"neither side"};
const present=(table:Table)=>table.participants.filter(t=>t.state&&t.state!=="Away"&&t.state!=="Arriving");
/** Who stands in an area right now, as far as this person can see. */
function inside(table:Table,caster:number,g:Area,grid?:Grid,size?:number,spot:Partial<Spot>|undefined=g.spot,picked?:Picked){
  const a=table.participants.find(p=>p.id===caster);
  if(!grid||!g.shape||!a?.at||!spot?.at||directed(g.shape)&&!spot.toward)return;
  const people=reached(present(table),a,g.shape,{at:g.centered?a.at:spot.at,toward:spot.toward},grid,size);
  return people&&adjusted(people,present(table),picked);
}
/** Several people for one attack, with how far each of them is from its target when there is a map. */
function AlsoHits({people,table,grid,target,chosen=[]}:{people:Table["participants"];table:Table;grid?:Grid;target?:number;chosen?:number[]}){
  const from=table.participants.find(p=>p.id===target)?.at;
  const away=(p:Table["participants"][number])=>{
    if(!grid||!from||!p.at)return "";
    const {x,y}=stepVector(from,p.at,grid.width,grid.wrap);
    return " · "+shortly(Math.hypot(x,y)*grid.feet)+" ft from the target";
  };
  return <div className="tb-roster">{people.filter(p=>p.id!==target).map(p=><label key={p.id}><input type="checkbox" name="others" value={p.id} defaultChecked={chosen.includes(p.id)}/> {p.name} ({sides[p.side]}){away(p)}</label>)}</div>;
}
const shortly=(n:number)=>Math.round(n*10)/10;
const alsoFrom=(data:FormData)=>data.getAll("others").map(Number).filter(id=>id!==Number(data.get("target")));
const named=(people:Table["participants"])=>people.map(p=>p.name+" ("+sides[p.side]+")").join(", ");
const open=(g:Area)=>g.shape?.missing==="degrees"?"The G.O.D. says how wide it is when it lands.":g.shape?.missing?"The G.O.D. says how large it is when it lands.":"";

/** Lets the caster put an area on the map before they commit. */
function PlaceArea({table,actor,group:g,plan}:{table:Table;actor:Table["participants"][number];group:Area;plan:Planner}){
  const mine=plan.placing?.actor===actor.id?plan.placing:undefined;
  const spot=mine?.spots[g.id],points=directed(g.shape!),active=mine?.group===g.id;
  const ready=!!spot?.at&&(!points||!!spot.toward);
  const people=ready?inside(table,actor.id,g,plan.grid,undefined,spot):undefined;
  const box=useRef<HTMLFieldSetElement>(null);
  // On a phone the panel makes room for the map while someone aims, so keep this part in view.
  useEffect(()=>{if(active)box.current?.scrollIntoView({block:"nearest"});},[active,ready]);
  if(g.centered&&!points)return <fieldset><legend>{groupLabel(g)} {g.range}</legend><small>It starts at {actor.name} and moves with them. {open(g)}</small></fieldset>;
  return <fieldset ref={box}><legend>{groupLabel(g)} {g.range}</legend>
    <button type="button" className="st-button" aria-pressed={active} onClick={()=>plan.place(actor.id,g)}>{ready?"Choose another place":"Choose on the map"}</button>
    {active&&!ready&&<p role="status">{plan.pointing?"Now choose which way it points.":"Choose the square where it starts. The arrow keys work on the map too."}</p>}
    {ready&&<p role="status">{people?people.length?"In it now: "+named(people)+".":"Nobody you can see stands in it now.":open(g)}</p>}
  </fieldset>;
}

type Reach=Extract<Result,{kind:"spell"}>["reach"];
/** Exclude Target and Include Target: as many people as the Spell was made for. */
function PickPeople({people,reach}:{people:Table["participants"];reach:Reach}){
  const [left,leave]=useState<number[]>([]),[more,add]=useState<number[]>([]);
  const both=reach.sides.length>1;
  const list=(title:string,name:string,note:string,most:number,chosen:number[],others:number[],set:(ids:number[])=>void)=>!!most&&<fieldset>
    <legend>{title} · Up to {most}</legend><small>{note}</small>
    {people.map(t=><label key={t.id}><input type="checkbox" name={name} value={t.id} checked={chosen.includes(t.id)}
      disabled={!chosen.includes(t.id)&&(chosen.length>=most||others.includes(t.id))}
      onChange={e=>set(e.target.checked?[...chosen,t.id]:chosen.filter(id=>id!==t.id))}/> {t.name} ({sides[t.side]}) </label>)}
    {name==="add"&&both&&chosen.map(id=><label key={id} className="st-field">{people.find(t=>t.id===id)?.name} counts as
      <select className="st-control" name={"as"+id} required defaultValue=""><option value="">Choose</option><option value="ally">An ally</option><option value="enemy">An enemy</option></select></label>)}
  </fieldset>;
  return <>
    {list("Exclude Target","leaveOut","The Spell passes over them, even when they stand in it.",reach.leaveOut,left,more,leave)}
    {list("Include Target","add","The Spell reaches them too"+(both||!reach.sides.length?".":reach.sides[0]==="allies"?", as it does an ally.":", as it does an enemy."),reach.add,more,left,add)}
  </>;
}
const pickedFrom=(data:FormData):Picked=>{
  const ids=(name:string)=>data.getAll(name).map(Number),leaveOut=ids("leaveOut"),add=ids("add");
  return {...leaveOut.length?{leaveOut}:{},...add.length?{add:add.map(id=>({id,...data.get("as"+id)?{as:String(data.get("as"+id)) as "ally"|"enemy"}:{}}))}:{}};
};
/** Components only lower the cost of a Spell. Nobody needs one to cast. */
function Components({terms:{components:c}}:{terms:CastingTerms}){
  return !c?null:c.count===1?<label><input type="checkbox" name="component" defaultChecked/> Use its component{c.about?": "+c.about:""}. It lowers the Mana cost. The Spell works without it too.</label>:
    <label className="st-field">Components used<input className="st-control" type="number" name="components" min={0} max={c.count} step={1} defaultValue={c.count} required/>
      <small>{c.about?c.about+". ":""}Each of them lowers the Mana cost. The Spell works without them too.</small></label>;
}
const componentsFrom=(data:FormData,{components:c}:CastingTerms)=>!c?undefined:c.count>1?Number(data.get("components")):data.has("component")?1:0;
/** When a delayed Spell goes off. Initiative counts down in a Round, so later means a lower number. */
function Moment({table:{round,point},first}:{table:Table;first?:string}){
  const [when,pick]=useState(first?"":"round");
  return <>
    <label className="st-field">When does it go off?<select className="st-control" name="when" value={when} onChange={e=>pick(e.target.value)}>
      {first&&<option value="">{first}</option>}
      <option value="round">In another Round</option>{point>0&&<option value="now">Later this Round</option>}</select></label>
    {when==="round"&&<label className="st-field">In which Round?<input className="st-control" type="number" name="round" min={round+1} step={1} required defaultValue={round+1}/></label>}
    {when&&<label className="st-field">At which Initiative?<input className="st-control" type="number" name="at" min={0} step={1} required={when==="now"} max={when==="now"?Math.ceil(point)-1:undefined}/>
      <small>{when==="now"?"It is Initiative "+point+" now, and it counts down.":"Leave this empty and it goes off as that Round begins."}</small></label>}
  </>;
}
const momentFrom=(data:FormData,round:number):Delay|undefined=>!data.get("when")?undefined:{round:data.get("when")==="now"?round:Number(data.get("round")),...data.get("at")?{at:Number(data.get("at"))}:{}};
const counts={ally:" as an ally",enemy:" as an enemy"};

export function ActionPicker({table,actor,scope,refresh,plan}:{plan:Planner;table:Table;actor:Table["participants"][number];scope:AtTable;refresh:()=>void}){
  const [list,show]=useState<Source[]>();
  const [error,warn]=useState("");
  const [magic,setMagic]=useState<Extract<Result,{kind:"spell"}>>();
  const spell=magic?.groups;
  const [chosen,select]=useState<Source>();
  const [measurement,measure]=useState<{choice:Selection;response:Extract<Result,{kind:"measure"}>}>();
  const [mode,changeMode]=useState("melee");
  const [firing,changeFiring]=useState(0);
  const [pending,wait]=useState(false);
  const [review,preview]=useState<{choice:Selection;facts:Review;aimable:AimPoint[];healable:string[];onePart:boolean}>();
  const nonce=useRef(0),dice=useDice();
  function clear(){plan.settle();measure(undefined);nonce.current++;wait(false);warn("");show(undefined);preview(undefined);select(undefined);}
  async function inspect(choice?:Selection,spellKey?:string){
    const request=++nonce.current;
    wait(true);warn("");
    try{
      const response=await reviewAction({...scope,token:table.token,actor:actor.id,choice,spellKey});
      if(request!==nonce.current)return;
      if(response.kind==="error")warn(response.message);
      if(response.kind==="spell")setMagic(response);
      if(response.kind==="options")show(response.options);
      if(choice&&response.kind==="measure")measure({choice,response});
      if(choice&&response.kind==="review"){measure(undefined);plan.hold();preview({choice,facts:response.review,aimable:"aimable" in response?response.aimable??[]:[],healable:"healable" in response?response.healable??[]:[],onePart:"onePart" in response&&!!response.onePart});}
    }catch{if(request===nonce.current)warn("Reconnect and review the action again.");}
    finally{if(request===nonce.current)wait(false);}
  }
  const targets=present(table).filter(t=>(t.id!==actor.id||!chosen||!["weapon","creature-attack","race-natural-attack"].includes(chosen.kind)));
  const zones=plan.grid&&chosen?.grouped?spell?.filter(g=>g.area)??[]:[];
  const spots=plan.placing?.actor===actor.id?plan.placing.spots:undefined;
  const placed=zones.map(g=>{
    const s=spots?.[g.id]??(g.centered&&actor.at?{at:actor.at}:undefined);
    return !g.shape?{at:actor.at!}:s?.at&&(!directed(g.shape)||s.toward)?{at:s.at,toward:s.toward}:undefined;
  });
  const facts=review?.facts;
  const ranged=chosen?.rangeMode==="ranged"||chosen?.rangeMode==="hybrid"&&mode==="ranged";
  const firingMode=chosen?.modes?.find(m=>m.id===firing);
  const m=measurement?.response.measure;
  const verdict=m&&table.distances?.findLast(r=>r.actor===actor.id&&r.key===m.key&&r.target===m.target&&r.distance===m.distance&&r.firingMode===m.firingMode&&(r.others??[]).join()===(m.others??[]).join());
  const names=(ids:number[])=>ids.map(id=>table.participants.find(t=>t.id===id)?.name).filter(Boolean).join(", ");
  const attack=!!chosen&&!chosen.preparation&&["weapon","creature-attack","race-natural-attack"].includes(chosen.kind);
  return <div className="tb-inspect">
    {measurement&&m?<div>
      <strong>{m.name} → {targets.find(t=>t.id===m.target)?.name}</strong>
      {m.distance!==undefined&&<p>Distance · {shortly(m.distance)} {m.unit}</p>}
      {m.others&&<p>Also hits · {names(m.others)}</p>}
      {m.wide&&<p>The G.O.D. says who else it hits.</p>}
      {verdict?.reason&&<p>{verdict.accepted?"Approved":"Rejected"} · {verdict.reason}</p>}
      {verdict?.accepted?<button className="st-button" disabled={pending} onClick={()=>void inspect(measurement.choice)}>{m.distance===undefined?"Review the attack":"Review approved shot"}</button>:
        verdict||measurement.response.waiting?<p role="status">{m.distance===undefined?verdict?.accepted===false?"Choose one target, or do something else.":"Waiting for the G.O.D. to confirm who it hits.":verdict?.accepted===false?"Choose a different distance or action.":"Waiting for the G.O.D. to confirm distance."}</p>:
        <Task scope={scope} submit={m.distance===undefined?"Ask the G.O.D. who it hits":"Ask G.O.D. to confirm distance"} after={refresh}
          action={{kind:"battle",token:table.token,order:{op:"range",actor:actor.id,selection:measurement.choice}}}/>}
      <button className="st-button" onClick={()=>measure(undefined)}>Back to choices</button>
    </div>:!list?<button className="st-button" disabled={pending} onClick={()=>void inspect()}>Weapons, items & powers</button>:
      !list.length?<p>No equipped weapons, attacks or active powers to choose from.</p>:
      !review?<form className="tb-inspect" onSubmit={e=>{
        e.preventDefault();if(!chosen)return;
        const data=new FormData(e.currentTarget);
        const groups=chosen.grouped?spell?.filter(g=>!g.area).map((g,i)=>g.self?[actor.id]:data.getAll("group"+i).map(Number)):undefined;
        void inspect({key:chosen.key,spell:groups,areas:zones.length?placed as Spot[]:undefined,...chosen.grouped?pickedFrom(data):{},components:chosen.grouped&&magic?componentsFrom(data,magic.terms):undefined,delay:momentFrom(data,table.round),position:data.has("position")?String(data.get("position")):undefined,target:groups?(groups.flat()[0]??actor.id):chosen.preparation?actor.id:Number(data.get("target")),
          others:alsoFrom(data).length?alsoFrom(data):undefined,
          rounds:data.has("rounds")?Number(data.get("rounds")):undefined,hands:data.has("hands")?Number(data.get("hands")) as 1|2:undefined,
          distance:data.has("distance")?Number(data.get("distance")):undefined,
          firingMode:data.has("firingMode")?Number(data.get("firingMode")):undefined,
          aim:data.has("aim")?Number(data.get("aim")):undefined,duration:data.has("duration")?Number(data.get("duration")):undefined,
          mode:data.has("mode")?String(data.get("mode")) as "melee"|"ranged":undefined});
      }}>
        <label className="st-field">Action source<select className="st-control" required disabled={pending} value={chosen?.key??""}
          onChange={e=>{const next=list.find(s=>s.key===e.target.value);plan.settle();select(next);setMagic(undefined);if(next?.grouped)void inspect(undefined,next.key);changeMode("melee");changeFiring(next?.modes?.[0]?.id??0);warn("");}}>
          <option value="">Choose a weapon, item or power</option>
          {list.map(s=><option key={s.key} value={s.key}>{s.name}{s.instanceId?" · copy "+s.instanceId:""}{s.uses?" · "+s.uses:""}</option>)}
        </select></label>
        {chosen?.unavailable?<p>{chosen.unavailable}</p>:chosen&&<>
          {chosen.position&&<label className="st-field">How is the target within melee reach?
            <input className="st-control" name="position" maxLength={600} required/>
            <small>This older attack has no recorded reach. Confirm the positions before committing.</small></label>}
          {chosen.rangeMode==="hybrid"&&<label className="st-field">Attack mode<select name="mode" value={mode} onChange={e=>changeMode(e.target.value)} className="st-control" disabled={pending}>
            <option value="melee">Melee</option><option value="ranged">Ranged</option></select></label>}
          {ranged&&!table.feet&&<label className="st-field">Distance ({chosen.distanceUnit??"ft"})<input name="distance" className="st-control" type="number" min={0} step="any" required/></label>}
          {ranged&&!!chosen.modes?.length&&<>
            <label className="st-field">Firing mode<select className="st-control" value={firing} name="firingMode" onChange={e=>changeFiring(+e.target.value)}>
              {chosen.modes.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
            </select></label>
            <label className="st-field">Aim (Initiative)<input className="st-control" name="aim" type="number" min={0} defaultValue={0}/></label>
            {firingMode?.sustained&&<label className="st-field">Firing duration (Initiative)<input className="st-control" name="duration" type="number" min={1} defaultValue={1} required/></label>}
          </>}
          {chosen.handedness?.toLowerCase()==="versatile"&&<label className="st-field">Hands<select name="hands" className="st-control" disabled={pending}>
            <option value="1">One</option><option value="2">Two</option></select></label>}
          {chosen.grouped?<>
            {spell?.filter(g=>!g.area).map((g,i)=><fieldset key={g.id}>
              <legend>{groupLabel(g)} {g.range} {g.self?" · Self":g.capacity?" · Up to "+g.capacity:""}</legend>
              {!g.self&&targets.map(t=><label key={t.id}><input type={g.capacity===1?"radio":"checkbox"} name={"group"+i} value={t.id} required={g.capacity===1}/> {t.name} </label>)}
            </fieldset>)}
            {zones.map(g=>g.shape?<PlaceArea key={g.id} table={table} actor={actor} group={g} plan={plan}/>:null)}
            {spell?.filter(g=>g.area&&(!plan.grid||!g.shape)).map(g=><small key={g.id}>{groupLabel(g)} {g.range} · The G.O.D. confirms who is in this area at resolution.</small>)}
            {magic&&<PickPeople key={chosen.key} people={present(table)} reach={magic.reach}/>}
            {magic&&<Components key={chosen.key+"c"} terms={magic.terms}/>}
            {magic?.terms.delayed&&<Moment key={chosen.key+"d"} table={table} first="As soon as it is cast"/>}
          </>:chosen.preparation?<><span>{chosen.preparation.stock}</span>
            {chosen.preparation.max&&<label className="st-field">Rounds to load<input name="rounds" className="st-control" type="number" min={1} max={chosen.preparation.max} required defaultValue={1}/></label>}
          </>:<label className="st-field">Target<select name="target" key={chosen.key} className="st-control" disabled={pending} required defaultValue="">
            <option value="">Choose a target</option>{targets.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
          {attack&&(chosen.wide?actor.player?<small>It can hit everyone near the target. The G.O.D. says who that is.</small>:
            <fieldset><legend>Who else does it hit?</legend><small>One roll counts for all of them, and each of them can defend.</small><AlsoHits key={chosen.key} people={present(table)} table={table}/></fieldset>:
            !chosen.modes?.length&&targets.length>1&&<details><summary>Hit several people with it</summary>
              <small>One roll counts for all of them, and each of them can defend. {actor.player?"The G.O.D. says whether that works.":""}</small><AlsoHits key={chosen.key} people={targets} table={table}/></details>)}
          <button disabled={pending||chosen.grouped&&!spell||placed.some(s=>!s)} type="submit" className="st-button">Review action</button>
        </>}
      </form>:facts&&<>
        <strong>{facts.name} → {facts.targets?.length===0?facts.areas?.length?"Area":"Self":(facts.targets??[facts.target,...facts.others??[]]).map(id=>table.participants.find(t=>t.id===id)?.name).join(", ")}</strong>
        <p>{facts.cost} Initiative · {(actor.initiative??0)-facts.cost} left{facts.range?" · "+facts.range:facts.distance!==undefined?" · "+shortly(facts.distance)+" ft":""}</p>
        {review.aimable.length>1&&<label className="st-field">Where to aim<select className="st-control" disabled={pending} value={review.choice.called??""}
          onChange={e=>void inspect({...review.choice,called:e.target.value===""?undefined:Number(e.target.value)})}>
          <option value="">Anywhere · the roll decides</option>
          {review.aimable.map(p=><option key={p.location} value={p.location}>{p.name}{p.penalty?" · −"+p.penalty+"% to hit":""}</option>)}</select></label>}
        {review.healable.length>1&&<label className="st-field">{review.onePart?"Which part to heal":"Heal first"}<select className="st-control" disabled={pending} value={review.choice.heal??""}
          onChange={e=>void inspect({...review.choice,heal:e.target.value||undefined})}>
          <option value="">Where it is needed most</option>{review.healable.map(name=><option key={name}>{name}</option>)}</select></label>}
        {facts.targetNumber!==null&&<span>Roll {facts.targetNumber} or higher</span>}
        {facts.modifiers.map((m,i)=><span key={i}>{m.label} · {m.value>0?"+":""}{m.value}{m.successes?m.value===1||m.value===-1?" success":" successes":"%"}</span>)}
        {facts.resources.map((r,i)=><span key={i}>{r.name} · {r.amount??"Review"}</span>)}
        {facts.terms?.components&&<span>{facts.terms.used?"Components used · "+facts.terms.used+" of "+facts.terms.components.count:"Without its component"+(facts.terms.components.count===1?"":"s")}</span>}
        {facts.terms?.surroundings&&<span>Surroundings{facts.terms.surroundings.about?" · "+facts.terms.surroundings.about:""} · the G.O.D. decides what they do to it.</span>}
        {facts.backlash&&<p role="alert">{facts.backlash.length?"Backlash · if it fails, its "+facts.backlash.join(" and ")+" damage hits the caster.":"Backlash · if it fails, the G.O.D. decides what it does to the caster."}</p>}
        {facts.delay&&<><span>Goes off · {describeDelay(facts.delay,table.round)}</span>
          <small>Until then you can change that moment or withdraw the Spell. Its Mana is spent when it is cast. If they are still casting when the moment comes, it goes off as soon as it is cast.</small></>}
        {facts.position&&<span>Melee reach · {facts.position}</span>}
        {facts.areas?.map(g=>{
          const people=inside(table,actor.id,g,plan.grid,undefined,undefined,facts);
          return <span key={g.id}>{groupLabel(g)} · {g.range??"Confirm with the G.O.D."}{people?" · in it now: "+(named(people)||"nobody you can see"):g.spot&&open(g)?" · "+open(g):""}</span>;
        })}
        {!!facts.areas?.some(g=>g.spot)&&<small>It affects everyone who stands there when it lands.</small>}
        {!!facts.leaveOut&&<span>Left out · {facts.leaveOut.map(id=>targets.find(t=>t.id===id)?.name).join(", ")}</span>}
        {!!facts.add&&<span>Added · {facts.add.map(({id,as})=>targets.find(t=>t.id===id)?.name+(as?counts[as]:"")).join(", ")}</span>}
        {facts.effects.length>0&&<span>Effects · {facts.effects.join(", ")}</span>}
        {facts.life&&<p role={facts.life.risked?undefined:"alert"}>{facts.life.missingMana} Mana short. {facts.life.risked?"If":"They can cast it anyway. If"} the Spell works, it takes {points(facts.life.hitPoints)}{facts.life.hitPointsLeft===null?"":" of the "+points(facts.life.hitPointsLeft)+" left"}{facts.life.hitPointsLeft===null||facts.life.hitPoints<facts.life.hitPointsLeft?"":facts.life.hitPoints>facts.life.hitPointsLeft?", and it kills the caster":", and the caster falls unconscious"}. If it fails, only the Mana is gone.{facts.life.raw&&" This is raw magic: once it begins, only the G.O.D. can stop it."}</p>}
        {facts.life&&!facts.life.risked&&<button className="st-button" disabled={pending} onClick={()=>void inspect({...review.choice,risk:true})}>Cast anyway and risk {points(facts.life.hitPoints)}</button>}
        {facts.targetNumber!==null&&<DiceField dice={dice}/>}
        <Task scope={scope} submit="Commit action" disabled={facts.cost>(actor.initiative??0)||!!facts.life&&!facts.life.risked||facts.targetNumber!==null&&dice.missing} after={()=>{clear();refresh();}}
          action={{kind:"battle",token:table.token,order:{op:"choose",actor:actor.id,pick:{source:"authored",use:{...review.choice,review:facts.review},dice:facts.targetNumber!==null?dice.dice:undefined}}}}/>
      </>}
    {pending&&<small role="status">Checking the current Character…</small>}
    {error&&<span role="alert">{error}</span>}
    {(list||pending||error)&&<button className="st-button" onClick={clear}>Cancel</button>}
  </div>;
}

/** Adds one square at a time to the path on the map. */
export function Arrows({plan}:{plan:Planner}){
  return <div className="tb-line">{([[-1,0,"←"],[0,-1,"↑"],[0,1,"↓"],[1,0,"→"]] as const).map(([x,y,label])=>
    <button key={label} type="button" className="st-button" onClick={()=>plan.nudge(x,y)}>{label}</button>)}</div>;
}
const feet=(n:number)=>Number(n.toFixed(3))+" ft";

type Reaction=Extract<Result,{kind:"responses"}>["choices"][number];
type Controls={scope:AtTable;refresh:()=>void;table:Table};
export function Response({table,scope,refresh,plan,request:r}:Controls&{plan:Planner;request:Table["responses"][number]}){
  const [found,set]=useState<Extract<Result,{kind:"responses"}>>();
  const [chosen,choose]=useState<Reaction>();
  const [error,warn]=useState("");
  const dice=useDice();
  const reach=chosen?.key==="dodge"?found?.reach:undefined,square=plan.grid?.feet;
  const path=plan.dodging?.answer===r.id?plan.path:[];
  const room=!!reach&&!!square&&square<=reach.feet+1e-6;
  const far=!!plan.preview&&!!reach&&plan.preview.feet>reach.feet+1e-6;
  function pick(next?:Reaction){plan.cancel();choose(next);}
  async function inspect(){
    try{
      const result=await reviewAction({...scope,token:table.token,actor:r.actor,opportunity:r.id});
      if(result.kind==="responses")set(result);
      else if(result.kind==="error")warn(result.message);
    }catch{warn("Reconnect to review your response.");}
  }
  return <div className="tb-inspect">
    <strong>{r.name} · {r.tackle?"Tackle · Choose No defense to cooperate":r.attacker?"Action by "+r.attacker:"Incoming action"}</strong>
    {r.controls&&!r.review?chosen?<>
      {reach&&square&&(reach.stays?<small>{reach.stays}</small>:!room?<small>They can move {feet(reach.feet)} while dodging. A square here is {feet(square)}, so they stay where they are.</small>:
        plan.dodging?.answer!==r.id?<button type="button" className="st-button" onClick={()=>plan.start(r.actor,{feet:reach.feet,speed:reach.speed,limbs:reach.limbs,answer:r.id})}>Move while dodging</button>:<>
        <span>Move up to {feet(reach.feet)}: click the map or use the arrows. The move happens even if the Dodge fails, and then the hit still lands.</span>
        <Arrows plan={plan}/>
        {!!path.length&&(plan.preview&&!far?<span role="status">Moves {feet(plan.preview.feet)}</span>:
          <span role="alert">{far?"That is "+feet(plan.preview!.feet)+". They can move up to "+feet(reach.feet)+".":"Choose clear, visible squares that fit the whole token."}</span>)}
        {!!path.length&&<button type="button" className="st-button" onClick={plan.undo}>Undo step</button>}
      </>)}
      {chosen.rolls&&<DiceField dice={dice}/>}
      <div className="tb-line">
      <Task scope={scope} after={()=>{plan.cancel();refresh();}} disabled={!!path.length&&(!plan.preview||far)||chosen.rolls&&dice.missing} submit={"Confirm "+chosen.label} action={{kind:"battle",token:table.token,
        order:{op:"respond",actor:r.actor,opportunity:r.id,choice:chosen.key,path:path.length?path:undefined,dice:chosen.rolls?dice.dice:undefined}}}/>
      <button className="st-button" onClick={()=>pick()}>Back</button></div></>:
      found?<>{found.choices.map(o=><button key={o.key} className="st-button" onClick={()=>pick(o)}>{o.label} · {o.cost} Initiative</button>)}
        <small>Only currently available responses are shown. Ask the G.O.D. about exceptions.</small></>:
        <button className="st-button" onClick={()=>void inspect()}>Review responses</button>:
      !r.review&&<p>Waiting for the Player.</p>}
    {error&&<span role="alert">{error}</span>}
    {table.setup&&!r.review&&r.mayHelp&&<details><summary>Offer an intervention</summary>
      <Task scope={scope} after={refresh} submit="Offer response"
        action={f=>({kind:"battle",token:table.token,order:{op:"permit",opportunity:r.id,reason:f.get("reason"),
          mode:f.get("kind"),cost:f.get("kind")==="tackle"?undefined:Number(f.get("cost")),
          target:f.get("target")===""?undefined:Number(f.get("target")),label:f.get("label")}})}>
        <label className="st-field">Response<select name="kind" className="st-control" defaultValue="" required>
          <option value="">Choose</option>{r.canTackle&&<option value="tackle">Tackle · 3 Initiative</option>}
          <option value="intervention">Other intervention</option></select></label>
        <label className="st-field">What can they do?<input className="st-control" name="label" maxLength={120} required/></label>
        <label className="st-field">Initiative for other intervention<input type="number" step="any" min="0" className="st-control" name="cost"/></label>
        <label className="st-field">Roll target (required for Tackle)<input type="number" step="any" className="st-control" name="target"/></label>
        <small>Leave the target empty for a response without a roll. They decide whether to accept.</small>
        <Reason/>
      </Task>
    </details>}
    {table.setup&&!r.tackle&&<details open={r.review&&!r.bystander}><summary>Check awareness and eligibility</summary>
      <Task scope={scope} after={refresh} submit="Record eligibility"
        action={f=>({kind:"battle",token:table.token,order:{op:"awareness",opportunity:r.id,allow:f.get("answer")==="yes",reason:f.get("reason")}})}>
        <label className="st-field">Can they respond?<select name="answer" required className="st-control" defaultValue="">
          <option value="">Choose</option><option value="yes" disabled={r.blocked}>Aware and eligible</option>
          <option value="no">Unable to respond</option></select></label>
        <Reason/>
      </Task>
    </details>}
  </div>;
}
function Reason(){
  return <label className="st-field">Reason for the record<input className="st-control" required name="reason" maxLength={600}/></label>;
}
type Hit=Table["outcomes"][number]["effects"][number];
function HitRuling({scope,refresh,table,work,effect}:{work:number;effect:Hit}&Controls){
  const [defeated,mark]=useState(false);
  return <details><summary>Review hit location and damage</summary>
    <Task scope={scope} after={refresh} submit="Update hit for review" action={f=>({kind:"battle",token:table.token,
      order:{op:"ruleHit",effect:effect.id,work,reason:f.get("reason"),location:Number(f.get("location")),
        damage:f.get("damage")?Number(f.get("damage")):undefined,injury:f.get("injury")||undefined,
        defeated,xp:defeated&&f.get("xp")?Number(f.get("xp")):undefined}})}>
      <label className="st-field">Hit location{effect.locations?
        <select name="location" className="st-control" required defaultValue={effect.locations.some(l=>l.number===effect.location)?effect.location??"":""}>
          <option value="">Choose a location</option>{effect.locations.map(l=><option key={l.number} value={l.number}>{l.number} · {l.name}</option>)}
        </select>:<input type="number" min={0} max={9} name="location" className="st-control" required defaultValue={effect.location??""}/>}</label>
      <label className="st-field">Final damage after protection<input name="damage" placeholder="Keep calculation" type="number" min={0} step="any" className="st-control"/></label>
      <label className="st-field">Injury, if applicable<input name="injury" className="st-control" maxLength={120}/></label>
      <label><input type="checkbox" checked={defeated} onChange={e=>mark(e.target.checked)}/> Confirm defeat</label>
      {defeated&&<label className="st-field">Defeat value in XP<input name="xp" type="number" min={0} step="any" className="st-control"/></label>}
      <Reason/><small>Review the result before applying the effects below.</small>
    </Task>
  </details>;
}
export function Distances({scope,refresh,table,grid}:Controls&{grid?:Grid}){
  return table.distances?.map(r=><Task scope={scope} key={r.id} after={refresh} submit={r.distance===undefined?"Record decision":"Record distance decision"} action={f=>({
    kind:"battle",token:table.token,order:{op:"distance",request:r.id,accept:f.get("decision")==="yes",others:r.wide||r.others?alsoFrom(f):undefined,
      modifier:f.get("modifier")?Number(f.get("modifier")):undefined,reason:f.get("reason")}})}>
    <strong>{table.participants.find(p=>p.id===r.actor)?.name} · {r.name} → {table.participants.find(p=>p.id===r.target)?.name}</strong>
    {(r.wide||r.others)&&<fieldset><legend>{r.wide?"Who else does it hit?":"They want to hit several people with one attack."}</legend>
      {r.about&&<p>{r.about}</p>}
      <small>One roll counts for all of them, and each of them can defend.</small>
      <AlsoHits people={present(table).filter(p=>r.wide||p.id!==r.actor)} table={table} grid={grid} target={r.target} chosen={r.others}/></fieldset>}
    {r.distance===undefined?<label className="st-field">Does it hit those you ticked?<select name="decision" className="st-control" defaultValue="" required>
      <option value="">Choose</option><option value="yes">{r.wide?"Yes, and its target":"Yes"}</option><option value="no">{r.wide?"It can’t be used now":"No, one target only"}</option></select></label>:<>
    <label className="st-field">Confirm {shortly(r.distance)} {r.unit}?<select name="decision" className="st-control" defaultValue="" required>
      <option value="">Choose</option><option value="yes">Confirm distance</option><option value="no">Reject</option>
    </select></label>
    <details><summary>Beyond long range</summary><label className="st-field">Modifier<input type="number" min={0} step="any" className="st-control" name="modifier"/></label></details></>}
    <Reason/>
  </Task>);
}
type Outcome=Table["outcomes"][number];
/** One area that is about to land. The map finds everyone in it. The G.O.D. can still change that. */
function Landing({table,outcome:o,index:i,grid}:{table:Table;outcome:Outcome;index:number;grid?:Grid}){
  const g=o.areas![i];
  const [size,measure]=useState(g.size);
  const [chosen,choose]=useState<number[]>();
  const people=inside(table,o.caster,g,grid,size,undefined,o);
  const mapped=!!grid&&!!g.spot&&!!g.shape;
  const name=(id:number)=>table.participants.find(t=>t.id===id)?.name;
  const ids=chosen??(mapped?undefined:o.add?.map(a=>a.id)??[]);
  return <fieldset>
    <legend>{o.label} · {groupLabel(g)} {g.range}</legend>
    {!!o.leaveOut&&<p>Left out by the caster: {o.leaveOut.map(name).join(", ")}.</p>}
    {!!o.add&&<p>Added by the caster: {o.add.map(({id,as})=>name(id)+(as?counts[as]:"")).join(", ")}.</p>}
    <input type="hidden" name={"area"+o.work+"-"+i} value={JSON.stringify(ids??{size})}/>
    {mapped&&!chosen&&g.shape!.missing&&<label className="st-field">{g.shape!.missing==="degrees"?"How wide is this cone, in degrees?":"How far does it reach from its middle, in feet?"}
      <input className="st-control" type="number" min={1} max={g.shape!.missing==="degrees"?360:100000} step="any" required value={size??""}
        onChange={e=>measure(e.target.value?Number(e.target.value):undefined)}/>
      <small>The rules leave this size open. It is remembered for this fight.</small></label>}
    {!ids?<>
      {people&&<p>{people.length?"Reaches "+named(people)+".":"Nobody stands in it."}</p>}
      <button type="button" className="st-button" onClick={()=>choose(people?.map(p=>p.id)??[])}>Change who it reaches</button>
    </>:<>
      {present(table).map(t=><label key={t.id}><input type="checkbox" checked={ids.includes(t.id)}
        onChange={e=>choose(e.target.checked?[...ids,t.id]:ids.filter(id=>id!==t.id))}/> {t.name} ({sides[t.side]}) </label>)}
      {mapped?<button type="button" className="st-button" onClick={()=>choose(undefined)}>Use the map again</button>:
        <label><input type="checkbox" required/> I confirm the selection. No names means the area is empty.</label>}
    </>}
  </fieldset>;
}
/** What the place does to a Spell that lands. It stays closed unless the Spell depends on its surroundings. */
function Place({outcome:{work,label,surroundings:s}}:{outcome:Outcome}){
  const [what,choose]=useState(s!.now?s!.now.percent===100?"100":s!.now.percent?"some":"0":"");
  const needed=s!.asks||!!s!.about;
  return <details open={needed}><summary>{label} · the surroundings{s!.about?": "+s!.about:""}</summary>
    <label className="st-field">What do they do to it?<select className="st-control" name={"place"+work} value={what} required={s!.asks} onChange={e=>choose(e.target.value)}>
      {(s!.asks||!s!.now)&&<option value="">{s!.asks?"Choose":"Nothing was said"}</option>}
      <option value="100">They change nothing</option><option value="some">It is weaker or stronger here</option><option value="0">It does nothing here</option></select></label>
    {what==="some"&&<label className="st-field">How strong is it here, in percent?<input className="st-control" type="number" name={"strength"+work} min={1} max={1000} step={1} required defaultValue={s!.now?.percent||50}/>
      <small>50 is half as strong, 150 is half as strong again. Damage, healing, bonuses and penalties change with it.</small></label>}
    {(what==="some"||what==="0")&&<label className="st-field">What in the surroundings does that?<input className="st-control" name={"why"+work} required maxLength={300} defaultValue={s!.now?.reason}/></label>}
  </details>;
}
const placeFrom=(data:FormData,work:number)=>{
  const what=data.get("place"+work);
  return what?[{work,percent:what==="some"?Number(data.get("strength"+work)):Number(what),reason:String(data.get("why"+work)??"")}]:[];
};
/** Who a Spell brings back to life. Nobody is a choice too. */
function Revive({scope,refresh,table,work,effect}:Controls&{work:number;effect:Table["outcomes"][number]["effects"][number]}){
  const {borrowed,health,limit}=effect.revival!;
  const dead=present(table).filter(a=>a.state==="dead"||a.state==="defeated");
  return <Task scope={scope} after={refresh} submit="Confirm who comes back" action={f=>{
    const people=f.getAll("person").filter(Boolean).map(Number),reason=f.get("reason");
    return {kind:"battle",token:table.token,order:people.length?{op:"revive",work,effect:effect.id,people,rounds:f.get("rounds")?Number(f.get("rounds")):undefined,reason}:
      {op:"ruleEffect",work,effect:effect.id,decision:"record",outcome:"Nobody comes back to life.",reason}};
  }}>
    <p>{limit===1?"One person comes":"Those you choose come"} back to life with {health} Health. {borrowed?"They keep their wounds, and live only while the Spell lasts. What would still kill them when it ends does.":"They stay alive."}</p>
    {dead.length?<fieldset className="st-field"><legend>Who comes back?</legend>
      {limit===1&&<label><input type="radio" name="person" value="" defaultChecked/> Nobody</label>}
      {dead.map(a=><label key={a.id}><input type={limit===1?"radio":"checkbox"} name="person" value={a.id}/> {a.name} ({sides[a.side]})</label>)}</fieldset>:<p>Nobody here is dead.</p>}
    {borrowed&&!!dead.length&&<label className="st-field">How many Rounds the Spell lasts<input className="st-control" type="number" name="rounds" min={1} max={1000}/></label>}
    <Reason/>
  </Task>;
}
/** A delayed Spell that waits. Its caster can let it go off, change its moment or withdraw it. */
function Held({scope,refresh,table,spell:{work,caster,label,when,controls}}:Controls&{spell:Table["held"][number]}){
  const order=(until:unknown)=>({kind:"battle" as const,token:table.token,order:{op:"delay" as const,actor:caster,work,until}});
  return <details><summary>{label} waits · goes off {when}</summary>
    {controls&&<>
      <Task scope={scope} after={refresh} submit="Let it go off now" action={order("now")}/>
      {!table.ended&&<details><summary>Change the moment</summary><Task scope={scope} after={refresh} submit="Change the moment" action={f=>order(momentFrom(f,table.round))}><Moment table={table}/></Task></details>}
      <details><summary>Withdraw the Spell</summary><Task scope={scope} after={refresh} submit="Withdraw the Spell" action={order("withdraw")}><p>It never goes off. The Mana isn&rsquo;t given back.</p></Task></details>
    </>}
    {table.setup&&<details><summary>It can&rsquo;t go off any more</summary>
      <Task scope={scope} after={refresh} submit="The Spell has ended" action={f=>({kind:"battle",token:table.token,order:{op:"endSpell",work,reason:f.get("reason")}})}><Reason/></Task></details>}
  </details>;
}
/** A Spell without damage failed and strikes back at its caster. */
function Backlash({scope,refresh,table,work,effect}:Controls&{work:number;effect:Hit}){
  const out=table.participants.find(a=>a.id===effect.target)?.state;
  return <Task scope={scope} after={refresh} submit="Confirm the Backlash" action={f=>({kind:"battle",token:table.token,
    order:{op:"backlash",work,effect:effect.id,mana:f.has("mana"),out:f.has("out"),other:f.get("other"),reason:f.get("reason")}})}>
    <label><input type="checkbox" name="mana"/> Their Mana is gone</label>
    {out!=="incapacitated"&&<label><input type="checkbox" name="out"/> They pass out</label>}
    <label className="st-field">Something else<input className="st-control" name="other" maxLength={400}/></label>
    <Reason/></Task>;
}
/** Spells that wait, or that act each Round. When one may have ended, the G.O.D. says so here. Otherwise they resolve it below. */
export function Going({scope,refresh,table}:Controls){
  return [...table.held.map(s=><Held key={"held"+s.work} scope={scope} refresh={refresh} table={table} spell={s}/>),...table.going.map(s=>{
    const line=s.label+(s.left?" goes on · "+s.left:" goes off now");
    return !table.setup?<p key={s.work}>{line}</p>:<details key={s.work+""+s.asks} open={s.asks}><summary>{line}</summary>
      {s.asks&&<p>It may have ended. Resolve it below if it still acts.</p>}
      <Task scope={scope} after={refresh} submit="The Spell has ended" action={f=>({kind:"battle",token:table.token,order:{op:"endSpell",work:s.work,reason:f.get("reason")}})}><Reason/></Task>
    </details>;
  })];
}
export function Outcomes({scope,refresh,table,grid}:Controls&{grid?:Grid}){
  const review=useRef<{token:string;effect:number}|null>(null);
  const results=useRef<HTMLDivElement>(null);
  const reviewed=(effect:number)=>()=>{
    review.current={token:table.token,effect};
    refresh();
  };
  useEffect(()=>{
    const target=review.current;
    if(!target||target.token===table.token)return;
    review.current=null;
    const heading=results.current?.querySelector<HTMLElement>(`[data-effect="${target.effect}"] > summary`);
    if(!heading)return;
    heading.closest("details")!.open=true;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:"center",inline:"nearest"});
  },[table.token]);
  if(!table.outcomes.length)return null;
  const pending=table.outcomes.filter(o=>!o.plan&&!o.defense?.length);
  const waiting=table.outcomes.some(o=>o.defense?.length||o.away.length);
  return <div ref={results}>
    {!!pending.length&&!waiting&&<Task scope={scope} submit="Resolve actions" after={refresh}
      action={f=>({kind:"battle",token:table.token,order:{op:"resolve",areas:pending.flatMap(o=>o.areas?[{work:o.work,
        groups:o.areas.map((_,i)=>JSON.parse(String(f.get("area"+o.work+"-"+i))))}]:[]),surroundings:pending.flatMap(o=>placeFrom(f,o.work))}})}>
      {pending.map(o=>o.areas?.map((_,i)=><Landing key={o.work+"-"+i} table={table} outcome={o} index={i} grid={grid}/>))}
      <p>{pending.map(o=>o.label).join(", ")}</p>
      {pending.map(o=>o.surroundings&&<Place key={"place"+o.work} outcome={o}/>)}
      <small>Check defenses, then apply confirmed costs and supported effects together.</small>
    </Task>}
    {table.outcomes.map(o=><div key={o.work}>
      {o.defense?.map(reaction=><Task key={reaction} scope={scope} after={refresh} submit="Rule on defense"
        action={f=>({kind:"battle",token:table.token,order:{op:"ruleDefense",work:o.work,reaction,success:f.get("result")==="yes",reason:f.get("reason")}})}>
        <label className="st-field">{o.label} · did the defense succeed?<select className="st-control" name="result" required defaultValue="">
          <option value="">Choose</option><option value="yes">Yes</option><option value="no">No</option></select></label><Reason/>
      </Task>)}
      {o.away.map(target=><Task key={"away"+target.id} scope={scope} after={refresh} submit="Record ruling"
        action={f=>({kind:"battle",token:table.token,order:{op:"ruleAway",work:o.work,target:target.id,lands:f.get("lands")==="yes",reason:f.get("reason")}})}>
        <label className="st-field">{o.label} · {target.name} left before it finished. Does it still reach them?<select className="st-control" name="lands" required defaultValue="">
          <option value="">Choose</option><option value="yes">Yes</option><option value="no">No</option></select></label><Reason/>
      </Task>)}
      {o.plan&&<details open><summary>{o.label} · review effects</summary>
        {o.effects.map(e=><details key={e.id} data-effect={e.id}><summary>{e.revival?"Back to life":e.manual?.name??e.change??(e.kind==="health.damage"?"Damage":e.kind==="health.heal"?"Healing":e.kind==="resource.life"?"Hit points for missing Mana":e.kind)}{!e.revival&&" · "+table.participants.find(a=>a.id===e.target)?.name} · {e.revival&&e.waiting?"Choose who":e.manual&&e.waiting?"Apply by hand":e.waiting?"Needs a ruling":e.status==="manual-resolved"?"done by hand":e.status}</summary>
          {e.manual?.notes.map((note,i)=><p key={i}>{note}</p>)}
          {e.final&&["health.damage","health.heal"].includes(e.kind)&&<p>
            {e.location!==null&&e.locations?.some(l=>l.number===e.location)?e.locations.find(l=>l.number===e.location)?.name+" · ":""}
            {e.status==="requires-god-ruling"?"Proposed ":""}{e.kind==="health.damage"?"Damage":"Healing"} {e.final}
            {e.base&&e.base!==e.final?" (base "+e.base+")":""}
          </p>}
          {e.reason&&<p>{e.reason}</p>}
          {e.summary&&<p>{e.summary}</p>}
          <details><summary>Calculation</summary><pre>{JSON.stringify(e.amount,null,2)}</pre></details>
          {e.ordinary&&e.locations?.length!==0&&["requires-god-ruling","calculated","approved"].includes(e.status)&&
            <HitRuling scope={scope} refresh={reviewed(e.id)} table={table} work={o.work} effect={e}/>}
          {!e.ordinary&&e.original&&e.waiting&&<Task scope={scope} after={reviewed(e.id)} submit="Review ruling"
            action={f=>({kind:"battle",token:table.token,order:{op:"incoming",work:o.work,effect:e.id,decision:f.get("decision"),
              location:f.get("location")?Number(f.get("location")):undefined,
              amount:f.get("amount")?Number(f.get("amount")):undefined,reason:f.get("reason")}})}>
            {e.explanation.filter(v=>v!==e.summary&&v!==e.reason).map((v,i)=><small key={i}>{v}</small>)}
            <label className="st-field">How should this affect the recipient?
              <select required name="decision" defaultValue="" className="st-control">
                <option value="">Choose a ruling</option>
                {!!e.locations?.length&&<option value="location">Recalculate at a location</option>}
                {e.original==="health.damage"?<>
                  <option value="damage">Set final damage</option><option value="healing">Convert to healing</option>
                </>:<option value="allow">Allow the effect</option>}
                <option value="prevent">Prevent the effect</option>
              </select>
            </label>
            {!!e.locations?.length&&<label className="st-field">Location<select name="location" defaultValue="" className="st-control">
              <option value="">No change</option>{e.locations.map(l=><option key={l.number} value={l.number}>{l.number} · {l.name}</option>)}
            </select></label>}
            {e.original==="health.damage"&&<label className="st-field">Amount for damage or healing<input className="st-control" type="number" name="amount" step="any" min={0}/></label>}
            <small>Review first, then confirm the remaining effects.</small><Reason/>
          </Task>}
          {e.manual&&e.waiting&&<details><summary>Give them a bonus, penalty or condition</summary>
            <Task scope={scope} after={reviewed(e.id)} submit="Give it" action={f=>({kind:"battle",token:table.token,
              order:{op:"affect",actor:e.target,reason:o.label,...lastingFrom(f)}})}>
              <LastingFields name={o.label.split(" · ").slice(1).join(" · ")} note={e.manual.notes.join(" ")}/></Task></details>}
          {e.revival&&e.waiting&&<Revive scope={scope} refresh={refresh} table={table} work={o.work} effect={e}/>}
          {e.backlash&&e.manual&&e.waiting&&<Backlash scope={scope} refresh={refresh} table={table} work={o.work} effect={e}/>}
          {!e.supported&&!e.revival&&!(e.backlash&&e.manual)&&e.waiting&&<Task scope={scope} after={refresh} submit="Record manual effect"
            action={f=>({kind:"battle",token:table.token,order:{op:"ruleEffect",work:o.work,effect:e.id,decision:"record",outcome:f.get("outcome"),reason:f.get("reason")}})}>
            <label className="st-field">Table outcome<input name="outcome" required maxLength={600} className="st-control"/></label><Reason/>
          </Task>}
        </details>)}
        <Task scope={scope} after={refresh} submit="Confirm decision" action={f=>({kind:"battle",token:table.token,
          order:{op:"ruleEffect",work:o.work,decision:f.get("decision"),reason:f.get("reason")}})}>
          <label className="st-field">Remaining effects<select className="st-control" name="decision" defaultValue="" required>
            <option value="">Choose</option>
            {o.effects.some(e=>e.manual&&e.waiting&&!e.choice)&&<option value="record">Apply them, and I do the rest by hand</option>}
            <option value="approve">Approve and apply</option>
            {!o.effects.some(e=>e.status==="applied"||e.manual&&e.status==="approved")&&<option value="decline">Decline this plan</option>}
          </select></label><Reason/>
        </Task></details>}
    </div>)}
  </div>;
}
