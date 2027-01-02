"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {Coins,entered} from "@/features/tabletop-interaction/money";
import {gatherRespite} from "./actions";
import type {Result} from "./commands";
import {Prompt,Task} from "./controls";
import type {Respite} from "./respite";
import type {HostProps} from "./welcome";

type Person=Respite["people"][number];
/** Something new from the Campaign's Items. Without `to` everyone who is ticked gets that many. */
type Extra={key:number;item:number;amount:number;to?:number};
const count=(name:string,max:number,initial=max)=><input className="st-control" type="number" aria-label="How many" name={name} min={1} max={max} defaultValue={initial} required/>;

function People({people,checked,about}:{people:Person[];checked:(p:Person)=>boolean;about:(p:Person)=>string}){
  return <fieldset className="stt-list"><legend>Who</legend>{people.map(p=><label key={p.id}>
    <input type="checkbox" name="characters" value={p.id} defaultChecked={checked(p)}/>
    <span>{p.name}{p.npc?" · NPC":""}<small>{about(p)}</small></span></label>)}</fieldset>;
}
function condition({health,mana,given,skills}:Person){
  return [health.of===null?health.lost?health.lost+" damage":"Unhurt":`Health ${health.now} of ${health.of}`+(health.parts.length?` (${health.parts.join(", ")})`:""),
    ...mana.map(m=>`${m.system} ${m.now} of ${m.of} Mana`),...given?[given+" hit points given for Mana"]:[],...skills].join(" · ");
}
/** A number, or all of it. */
function Regained({name,label}:{name:string;label:string}){
  const [all,every]=useState(false);
  return <div className="stt-regained"><label className="st-field">{label}<input className="st-control" type="number" name={name} min={1} placeholder="0" disabled={all}/></label>
    <label className="stt-check"><input type="checkbox" name={name+"-all"} checked={all} onChange={e=>every(e.target.checked)}/>All of it</label></div>;
}

export function RestAndRewards({scope,data:table}:HostProps){
  const router=useRouter();
  const [data,show]=useState<Respite>();
  const [problem,warn]=useState("");
  const [told,tell]=useState<{by:"rest"|"loot";message:string}>();
  const [round,next]=useState(0);
  const [plan,choose]=useState<number>();
  const {campaign,session,scene}=scope;
  // The table is read again after every change, by anyone. What is typed here stays.
  useEffect(()=>{
    let current=true;
    gatherRespite({campaign,session,scene}).then(found=>{
      if(!current)return;
      if("error" in found)warn(found.error);else{warn("");show(found);}
    },()=>{if(current)warn("Reconnect to see who is here.");});
    return ()=>{current=false;};
  },[campaign,session,scene,table,round]);
  const done=(by:"rest"|"loot")=>({message}:Result)=>{tell({by,message});next(n=>n+1);choose(undefined);router.refresh();};
  // It stands under the button that was pressed. At the top nobody would see it.
  const answer=(by:"rest"|"loot")=>told?.by===by&&<p role="status">{told.message}</p>;
  if(!data)return <div className="stt-flow"><p role={problem?"alert":"status"}>{problem||"Looking who is here…"}</p></div>;
  const pack=table.packs.find(p=>p.id===plan);
  return <div className="stt-flow">
    {problem&&<p role="alert">{problem}</p>}
    {data.fighting&&<p>There is a fight here. Resting and handing out wait until it is over.</p>}
    <details open><summary>Rest</summary>
      <Task key={"rest-"+round} scope={scope} disabled={data.fighting} submit="Let them rest" after={done("rest")} action={f=>{
        const back=(name:string)=>f.has(name+"-all")?"all":Number(f.get(name))||undefined;
        return {kind:"rest",characters:f.getAll("characters"),health:back("health"),mana:back("mana"),given:Number(f.get("given"))||undefined,note:f.get("note")};
      }}>
        <People people={data.people} checked={p=>!p.npc} about={condition}/>
        <div className="stt-grid"><Regained name="health" label="Health back, for each injured part"/><Regained name="mana" label="Mana back, in each pool"/></div>
        {data.people.some(p=>p.given)&&<label className="st-field">Hit points given for Mana that come back<input className="st-control" type="number" name="given" min={1} placeholder="0"/></label>}
        <small>No rule says how much a rest gives back, so you decide. All of the Health also heals recorded injuries.</small>
        <Prompt name="note" label="How they rested (optional)" limit={600}/>
      </Task>
      {answer("rest")}
    </details>
    <details open><summary>Hand out loot and money</summary>
      <Prepared {...{scope,data:table}} chosen={plan} choose={choose}/>
      <HandOut key={round+"-"+(pack?.id??"")} {...{scope,data:table}} here={data} pack={pack} done={done("loot")}/>
      {answer("loot")}
    </details>
  </div>;
}

/** What was planned before play fills in the form. */
function Prepared({data,chosen,choose}:HostProps&{chosen?:number;choose:(id?:number)=>void}){
  const packs=data.packs.filter(p=>p.kind==="reward"&&(p.details.item||p.details.credits));
  if(!packs.length)return null;
  return <label className="st-field">Start from a planned reward<select className="st-control" value={chosen??""} onChange={e=>choose(Number(e.target.value)||undefined)}>
    <option value="">None</option>{packs.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>;
}

function HandOut({scope,here,pack,done}:HostProps&{here:Respite;pack?:HostProps["data"]["packs"][number];done:(result:Result)=>void}){
  const planned=pack?.details;
  const [extra,set]=useState<Extra[]>(()=>planned?.item?[{key:0,item:planned.item,amount:planned.quantity}]:[]);
  const [from,source]=useState("");
  const nobody=<option value="">Leave it</option>;
  const people=here.people.map(p=><option key={p.id} value={p.id}>{p.name}</option>);
  const row=(key:string,label:string,quantity:number)=><div className="stt-loot" key={key}><span>{label} × {quantity}</span>
    {count("n:"+key,quantity)}<select className="st-control" aria-label={"Who gets "+label} name={"to:"+key} defaultValue="">{nobody}{people}</select></div>;
  const change=(key:number,part:Partial<Extra>)=>set(list=>list.map(e=>e.key===key?{...e,...part}:e));
  return <Task scope={scope} disabled={here.fighting} submit="Hand it out" after={done} action={f=>{
    const wanted=(key:string)=>({to:Number(f.get("to:"+key)),amount:Number(f.get("n:"+key))});
    const credits=entered(f,here.money);
    return {kind:"handOut",characters:f.getAll("characters"),reason:f.get("reason"),
      money:credits?{credits,split:f.get("share")==="split",from:Number(from)||undefined}:undefined,
      things:[...here.here.flatMap(t=>t.lots.map(l=>({from:"scene",target:t.id,lot:l.id,...wanted(l.id)}))),
        ...here.bodies.flatMap(b=>b.things.map(t=>({from:"person",npc:b.id,item:t.item,instance:t.instance,...wanted([b.id,t.item,t.instance].join("-"))})))].filter(t=>t.to)
        .concat(extra.filter(e=>e.item).map(({item,amount,to})=>({from:"library",item,amount,to})) as never)};
  }}>
    <People people={here.people} checked={p=>planned?.characters.length?planned.characters.includes(p.id):!p.npc} about={p=>p.purse}/>
    <fieldset className="stt-list"><legend>Money</legend>
      <Coins money={here.money} initial={planned?.credits}/>
      <label className="stt-check"><input type="radio" name="share" value="split" defaultChecked/>Everyone ticked shares it</label>
      <label className="stt-check"><input type="radio" name="share" value="each"/>Everyone ticked gets this much</label>
      {here.bodies.some(b=>b.purse)&&<label className="st-field">It comes from<select className="st-control" value={from} onChange={e=>source(e.target.value)}>
        <option value="">New money</option>{here.bodies.filter(b=>b.purse).map(b=><option key={b.id} value={b.id}>{b.name} · has {b.purse}</option>)}</select></label>}
    </fieldset>
    {here.here.map(t=><fieldset key={t.id}><legend>{t.name}</legend>{t.lots.map(l=>row(l.id,l.label,l.quantity))}</fieldset>)}
    {here.bodies.filter(b=>b.things.length).map(b=><details key={b.id}><summary>What {b.name} has</summary>
      {b.things.map(t=>row([b.id,t.item,t.instance].join("-"),t.label+(t.instance?" #"+t.instance:""),t.quantity))}</details>)}
    <fieldset><legend>New Items from this Campaign</legend>
      {extra.map(e=><div className="stt-loot" key={e.key}>
        <select className="st-control" aria-label="Item" value={e.item||""} required onChange={v=>change(e.key,{item:Number(v.target.value)})}>
          <option value="">Choose an Item</option>{here.items.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input className="st-control" type="number" aria-label="How many" min={1} max={1000} value={e.amount||""} required onChange={v=>change(e.key,{amount:Number(v.target.value)})}/>
        <select className="st-control" aria-label="Who gets it" value={e.to??""} onChange={v=>change(e.key,{to:Number(v.target.value)||undefined})}>
          <option value="">Everyone ticked gets that many</option>{people}</select>
        <button type="button" className="st-button" onClick={()=>set(list=>list.filter(o=>o.key!==e.key))}>Take out</button>
      </div>)}
      <button type="button" className="st-button" onClick={()=>set(list=>[...list,{key:(list.at(-1)?.key??0)+1,item:0,amount:1}])}>Add an Item</button>
    </fieldset>
    <Prompt name="reason" label="What it is for" initial={pack?.title??"Loot"} required limit={600}/>
  </Task>;
}
