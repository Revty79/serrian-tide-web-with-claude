"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {CardPanel} from "@/components/cards";
import {GiveLife} from "@/app/characters/give-life";
import {useLive} from "@/features/tabletop-multiplayer/connection";
import {actAtTable} from "@/features/tabletop-session/actions";
import {newRequest,Prompt,Task} from "@/features/tabletop-session/controls";
import type {AtTable} from "@/features/tabletop-session/commands";
import type {TableView} from "@/features/tabletop-map/read";
import {History,Archive} from "./history-panel";
import {Rewards} from "./reward-panel";
import {Automation} from "./automation-panel";
import {Gear,CostDecisions} from "./gear";
import {Deeds,DeedRequests} from "./deeds-form";
import {Corrections} from "./correct-panel";
import {SourceRules} from "./source-rules";
import {WoundsForm} from "./wounds-form";
import {DurabilityForm,Strains} from "./durability-form";
import {ActionPicker,Arrows,Going,Response,Outcomes,Distances,points} from "./action-picker";
import {LastingFields,lastingFrom,lastingLine} from "./lasting-form";
import {Falls,useFalls} from "./falls";
import {FightRolls} from "./fight-rolls";
import {DiceField,useDice} from "@/features/tabletop-multiplayer/dice-field";
import {SecondRolls} from "@/features/tabletop-multiplayer/second-rolls";
import type {Planner} from "./planner";
import type {BattleView} from "./read";
import type {Entrant,Order} from "./model";
import "./panel.css";

type Active=Extract<BattleView,{kind:"battle"}>;
type Setup=Extract<BattleView,{kind:"setup"}>["setup"];
type Person=Active["participants"][number];
type Table=Exclude<TableView,{kind:"waiting"}>;
type Controls={scope:AtTable;refresh:()=>void;token?:string};
const number=(data:FormData,key:string)=>Number(data.get(key));
const value=(data:FormData,key:string)=>String(data.get(key)??"").trim();
function command(token:string|undefined,order:Order){return {kind:"battle",token,order};}
function Action({ctx,order,label,disabled}:{ctx:Controls;order:Order;label:string;disabled?:boolean}){
  const [paid,lock]=useState<string>();
  const waiting=order.op==="step"&&!!paid&&paid===ctx.token;
  return <Task scope={ctx.scope} submit={label} disabled={disabled||waiting} action={command(ctx.token,order)}
    after={()=>{if(order.op==="step")lock(ctx.token);ctx.refresh();}}/>;
}
function Explanation(){return <Prompt label="Reason for the record" name="reason" limit={600} required/>;}
type Row={id:number;kind:"player"|"npc"|"creature";name:string;
  /** Where a player already stands on this map, they stay. */
  standing?:boolean;
  /** More than one way to move. */
  modes?:string[]};
function key(row:Row){return row.kind+row.id;}
function admission(row:Row,data:FormData,index:number):Entrant{
  const id=key(row),cell=index?id+"-"+index+"-":id;
  return {character:row.kind==="creature"?undefined:row.id,creature:row.kind==="creature"?row.id:undefined,
    side:value(data,id+"side") as Entrant["side"],hidden:data.has(id+"hidden"),
    width:number(data,id+"width"),height:number(data,id+"height"),mode:value(data,id+"mode")||undefined,
    at:data.has(cell+"x")&&value(data,cell+"x")&&value(data,cell+"y")?{x:number(data,cell+"x"),y:number(data,cell+"y")}:undefined,
    ruling:value(data,id+"why")?{dexterity:number(data,id+"dex"),movement:number(data,id+"move"),reason:value(data,id+"why")}:undefined};
}
function Choice({row,mapped,count,groups,matched}:{matched:boolean;row:Row;mapped:boolean;count:number;groups:Setup["groups"]}){
  const id=key(row);
  const [chosen,choose]=useState(count>0);
  const [amount,setAmount]=useState(String(count||1));
  const several=row.kind==="creature",copies=several&&chosen?Math.min(100,Math.max(1,Math.floor(Number(amount)||1))):1;
  const place=(i:number)=><div className="tb-line" key={i}>{["x","y"].map(k=>
    <label className="st-field" key={k}>{copies>1?"#"+(i+1)+" ":""}{k.toUpperCase()}
      <input className="st-control" type="number" name={(i?id+"-"+i+"-":id)+k} required={(several||row.kind==="player")&&!i} min={0}/>
    </label>)}</div>;
  return <div className="tb-person" hidden={!chosen&&!matched} style={!chosen&&!matched?{display:"none"}:undefined}>
    <label><input type="checkbox" value={id} name="members" checked={chosen} onChange={e=>choose(e.target.checked)}/> {row.name}</label>
    {groups.map(g=><button type="button" key={g.id} className="st-button" onClick={()=>{choose(true);if(several)setAmount(String(g.quantity));}}>
      Use {g.title}{several&&" × "+g.quantity}
    </button>)}
    {chosen&&<>
      {several&&<label className="st-field">Quantity of {row.name}
        <input className="st-control" type="number" min={1} max={100} step={1} required name={id+"quantity"} value={amount} onChange={e=>setAmount(e.target.value)}/>
      </label>}
      <div className="tb-line">
        <select aria-label={row.name+" side"} className="st-control" name={id+"side"} defaultValue={row.kind==="player"?"ally":row.kind==="creature"?"enemy":"neutral"}>
          <option value="ally">Ally</option><option value="enemy">Enemy</option><option value="neutral">Neutral</option></select>
        {row.kind!=="player"&&<label><input type="checkbox" name={id+"hidden"}/> Hidden</label>}
      </div>
      {mapped&&!row.standing&&<>{row.kind==="player"&&<p>Not on this map yet. Choose the square where they arrive.</p>}{place(0)}
        {copies>1&&<><p>The others stand on the nearest open ground around #1.</p>
          <details><summary>Place the others yourself</summary>{Array.from({length:copies-1},(_,i)=>place(i+1))}</details></>}</>}
      <details><summary>Size, movement or missing statistics</summary>
        <div className="tb-line">{["width","height"].map(k=><label className="st-field" key={k}>{k}<input name={id+k} type="number" min={1} max={32} defaultValue={1} className="st-control"/></label>)}</div>
        {row.modes?<label className="st-field">How they move<select name={id+"mode"} className="st-control">{row.modes.map(mode=><option key={mode} value={mode}>{mode}</option>)}</select></label>:
          <label className="st-field">Movement mode<input name={id+"mode"} className="st-control" placeholder="First available"/></label>}
        <p>Only if the saved statistics are incomplete, rule on both values for this encounter.</p>
        <div className="tb-line">{["dex","move"].map(k=><label className="st-field" key={k}>{k==="dex"?"Dexterity":"Movement"}<input name={id+k} type="number" step="any" min={0} className="st-control"/></label>)}</div>
        <label className="st-field">Ruling<input name={id+"why"} className="st-control"/></label>
      </details>
    </>}
  </div>;
}

function Roster({data,setup,ctx,b}:{data:Table;setup:Setup;ctx:Controls;b?:Active}){
  const [draft,select]=useState(0);
  const [search,filter]=useState("");
  const prepared=setup.prepared.find(e=>e.id===draft);
  const mapped=data.kind==="map";
  const rows:Row[]=[...setup.people.map(p=>({...p,kind:"player" as const,standing:mapped&&data.tokens.some(t=>t.id===p.id)})),
    ...(data.activity?.manager?.people.records??[]).map(p=>({...p,kind:"npc" as const})),
    ...setup.creatures.map(p=>({...p,kind:"creature" as const}))].filter(p=>p.kind==="creature"||!b?.participants.some(a=>a.id===p.id));
  return <div>
    {!b&&setup.prepared.length>0&&<label className="st-field">Start from<select className="st-control" value={draft} onChange={e=>select(+e.target.value)}>
      <option value={0}>Improvise</option>{setup.prepared.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select></label>}
    <Task key={draft} scope={ctx.scope} after={ctx.refresh} submit={b?"Bring them in":"Start combat"} action={f=>{
      const people=rows.filter(p=>f.getAll("members").includes(key(p))).flatMap(p=>
        Array.from({length:Math.min(100,number(f,key(p)+"quantity")||1)},(_,i)=>admission(p,f,i)));
      if(b)return {kind:"battle",token:ctx.token,order:{op:"join",people,nextRound:f.has("next"),reason:value(f,"reason")}};
      return command(ctx.token,{op:"start",title:value(f,"title"),people,prepared:prepared?.id,
        ...mapped?data.selection:{},feet:number(f,"feet")||undefined,scaleReason:value(f,"why")||undefined});
    }}>
      {!b&&<Prompt label="Encounter name" initial={prepared?.title??"Unexpected encounter"} required limit={120}/>}
      <p>{b?"Choose everyone who arrives now.":"Choose who’s involved. Everyone else keeps their place while exploration waits."}</p>
      {mapped&&<p>Players on the map keep their places. Give everyone new a clear starting square.</p>}
      <p>Choose a Creature to set its quantity. A prepared group fills in the number. {b?"Up to 100 can arrive at once.":"Review up to 100 participants in total."}</p>
      <label className="st-field">Find a participant<input type="search" className="st-control" value={search} onChange={e=>filter(e.target.value)}/></label>
      <div className="tb-roster">{rows.map(row=><div key={key(row)}>
        <Choice row={row} mapped={mapped} matched={row.name.toLowerCase().includes(search.trim().toLowerCase())} count={prepared?(row.kind==="creature"?prepared.creatures:prepared.characters).filter(id=>id===row.id).length:0}
          groups={setup.groups.filter(g=>(b||!g.late)&&(row.kind==="creature"?g.creature===row.id:g.characters.includes(row.id)))}/>
      </div>)}</div>
      {mapped&&!b&&<details><summary>Set or correct map scale</summary>
        <label className="st-field">Feet per square<input name="feet" type="number" step="any" min="0" className="st-control"/></label>
        <Prompt label="Reason for correction" name="why"/></details>}
      {b&&<><label><input type="checkbox" name="next"/> Arrive next Round</label><Explanation/></>}
    </Task>
  </div>;
}

function Movement({ctx,p,plan}:{ctx:Controls;p:Person;plan:Planner}){
  const {preview,path}=plan;
  const left=(p.initiative??0)-(preview?.cost??0);
  return <div className="tb-inspect">
    <strong>Move · {p.name}</strong>
    <span>Click the map to add steps, or use the arrows. The server checks terrain as you move.</span>
    <Arrows plan={plan}/>
    {preview?<div role="status">{Number(preview.feet.toFixed(6))} ft · {preview.cost} Initiative · {left} left
      {preview.injury&&<p>{preview.injury} Each step rounds up.</p>}
      <details><summary>Review {path.length} {path.length===1?"step":"steps"}</summary>{preview.steps.map((s,i)=>
        <div key={i}>{s.to.x}, {s.to.y} · {s.feet} ft · {s.cost} Initiative</div>)}</details></div>:
      !!path.length&&<span role="alert">Choose clear, visible squares that fit the whole token.</span>}
    <div className="tb-line">
      <Action ctx={{...ctx,refresh:()=>{plan.cancel();ctx.refresh();}}} label="Confirm move"
        disabled={!preview||left<0} order={{op:"choose",actor:p.id,pick:{source:"move",path}}}/>
      <button className="st-button" disabled={!path.length} onClick={plan.undo}>Undo step</button>
      <button className="st-button" onClick={plan.cancel}>Cancel</button>
    </div>
  </div>;
}

function Inspect({ctx,p,b,plan}:{ctx:Controls;p:Person;b:Active;plan:Planner}){
  const [pick,select]=useState("");
  const [target,aim]=useState(0);
  const [mode,change]=useState("");
  const dice=useDice(false);
  const options=b.paused?[]:p.options;
  const selected=options.find(o=>o.source===pick),rolls=!!selected&&["Strength","Grappling"].includes(selected.source)&&selected.label!=="Break free";
  const acting=p.acts&&!b.paused;
  // Raw magic that takes its caster's life is for the G.O.D. to stop, and not for the Player.
  const raw=p.detail?.pending?.raw,stops=raw?!p.controls:p.controls;
  if(plan.actor===p.id&&!plan.dodging&&!b.paused)return <Movement ctx={ctx} p={p} plan={plan}/>;
  return <div className="tb-inspect">
    <h3>{p.name} · {p.state}{p.held?" · Grappled":""}</h3>
    {p.detail&&<p>{p.detail.movement} · {Number(p.detail.speed.toFixed(3))} ft per point{p.detail.load?"":" unburdened"} · +{p.detail.allocation} per Round{p.detail.newPool?", and the Initiative for "+p.detail.movement+" from the next Round on":""}</p>}
    {p.detail?.load&&(p.detail.load.percent<100||p.detail.load.note)&&<p>{p.detail.load.unknown?"Cannot move yet. ":p.detail.load.percent<100?"Movement "+p.detail.load.percent+"% · ":""}{p.detail.load.note}{p.detail.load.unknown?" The G.O.D. sets it under Manage participant.":""}</p>}
    {p.detail?.poisons.map(poison=><p key={poison.id}>Poisoned · {poison.name}{poison.about&&" · "+poison.about}</p>)}
    {p.detail?.lasting.map(e=><p key={e.key}>{lastingLine(e)}</p>)}
    {p.detail?.pending&&<p>{p.detail.pending.label} · {p.detail.pending.spent} spent · {p.detail.pending.left} left</p>}
    {raw&&<p>This is raw magic. If it works, it takes {points(p.detail!.pending!.life!)} from {p.controls?"you":p.name}. {p.controls?"Only your G.O.D. can stop it now.":"Whether it can still be stopped is your decision."}</p>}
    {p.detail?.pending&&stops&&p.state==="Committed"&&!b.paused&&(!b.responses.length||raw&&b.responses.some(r=>r.actor===p.id))&&<details><summary>Give up this action</summary>
      <p>This costs the {p.detail.pending.spent} Initiative already spent and nothing more. Mana and ammunition that are used up don&apos;t come back.{p.detail.pending.moving&&" You stay on the last square you reached."}{!!p.detail.pending.life&&` The Spell then doesn't take the ${points(p.detail.pending.life)} it still needs.`}</p>
      <div className="tb-line"><Action ctx={ctx} label={"Give up "+p.detail.pending.label} order={{op:"giveUp",actor:p.id}}/></div></details>}
    {p.mayWake&&b.setup&&<Wake ctx={ctx} p={p}/>}
    {p.detail?.locked&&<p>Locked. Waiting for the other choices.</p>}
    {p.decide&&!b.paused&&<div className="tb-line">{(raw&&!stops?[true]:[true,false]).map(resume=><Action key={String(resume)} ctx={ctx} label={resume?"Continue":"Abandon"} order={{op:"disposition",actor:p.id,resume}}/>)}</div>}
    {acting&&!selected&&p.state==="holding"&&<p>Holding. Step in now with an action of their own, or wait for a better moment.</p>}
    {!selected?<div className="tb-line">{options.map(o=><button className="st-button" key={o.source} disabled={o.cost<0} onClick={()=>{aim(0);change("");if(o.source==="move")plan.start(p.id);else select(o.source);}}>{o.label}</button>)}</div>:
      <div><strong>{selected.label}</strong><p>{selected.cost} Initiative · {(p.initiative??0)-selected.cost} left</p>
        {selected.source==="Grapple"&&<>
          <label className="st-field">Choose a target<select className="st-control" value={target} onChange={e=>aim(+e.target.value)}>
            <option value={0}>Select a participant</option>
            {b.participants.filter(a=>a.id!==p.id&&a.state&&!["Away","Arriving"].includes(a.state)).map(a=>
              <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <small>The G.O.D. checks contact and resolves the hold at the table.</small></>}
        {selected.source==="mode"&&<>
          <label className="st-field">How they move from then on<select className="st-control" value={mode} onChange={e=>change(e.target.value)}>
            <option value="">Choose</option>
            {p.detail?.modes.map(m=><option key={m.movementMode} value={m.movementMode}>{m.movementMode} · {Number(m.baseMovement.toFixed(3))} ft per point · +{m.normalTotalInitiative} per Round</option>)}</select></label>
          <small>They move the new way as soon as this is done. The Initiative that goes with it begins next Round.</small></>}
        {["Strength","Grappling"].includes(selected.source)&&<p>{selected.label==="Break free"?"The one holding on is paralyzed. No roll is needed.":<>Opposed {selected.source} · a failed escape still costs Initiative.</>}</p>}
        {rolls&&<DiceField dice={dice}/>}
        {selected.source==="hold"&&<p>Keep your balance and stay ready to intervene.</p>}
        {selected.source==="pass"&&<p>You are done for this Round: no more actions, and no defense either. Unused Initiative stays yours. Hold keeps you ready.</p>}
        <div className="tb-line"><Action ctx={{...ctx,refresh:()=>{select("");ctx.refresh();}}} order={{op:"choose",actor:p.id,pick:{source:selected.source,target:selected.source==="Grapple"?target:undefined,mode:selected.source==="mode"?mode:undefined,dice:rolls?dice.dice:undefined}}} disabled={rolls&&dice.missing||selected.cost<0||selected.cost>(p.initiative??0)||selected.source==="Grapple"&&!target||selected.source==="mode"&&!mode} label={"Confirm "+selected.label}/>
          <button className="st-button" onClick={()=>select("")}>Cancel</button></div></div>}
    {!selected&&acting&&<ActionPicker key={b.token} plan={plan} table={b} actor={p} scope={ctx.scope} refresh={ctx.refresh}/>}
    {!selected&&p.id>0&&acting&&<Gear key={b.token+"-gear"} table={b} actor={p} scope={ctx.scope} refresh={ctx.refresh}/>}
    {!selected&&acting&&<Deeds key={b.token+"-deeds"} table={b} actor={p} scope={ctx.scope} refresh={ctx.refresh}/>}
    {!selected&&p.detail?.magic&&acting&&<LifeForMana key={p.id} ctx={ctx} p={p}/>}
    {b.setup&&p.detail?.pending?.moving&&<details><summary>Interrupt movement</summary>
      <Task scope={ctx.scope} submit="Stop movement" after={ctx.refresh} action={f=>command(ctx.token,{op:"stop",actor:p.id,reason:value(f,"reason")})}>
        <p>Charge the current step. Keep the last reached square.</p><Explanation/></Task></details>}
    {b.setup&&(!b.ended||p.state==="Paralyzed"||p.held)&&p.state!=="Arriving"&&<Ruling ctx={ctx} p={p} paused={b.paused}/>}
  </div>;
}

/** Unfinished fights in other Scenes. Only the G.O.D. is told. */
function Elsewhere({scope,fights}:{scope:AtTable;fights:Active["elsewhere"]}){
  return fights.map(f=><p key={f.scene}>{f.aside?"Set aside in":"A fight goes on in"} <Link href={"/convergence/god/run-active?campaign="+scope.campaign+"&session="+scope.session+"&scene="+f.scene}>{f.where}</Link> · {f.title} · Round {f.round}</p>);
}

function LifeForMana({ctx,p}:{ctx:Controls;p:Person}){
  const live=useLive();
  return <GiveLife characterId={p.id} onGiven={ctx.refresh} give={async ({system,kind,amount})=>{
    const reply=await actAtTable({...ctx.scope,playRevision:live?.stamp.revision,request:newRequest(),action:command(ctx.token,{op:"giveLife",actor:p.id,system,kind,amount})});
    if(reply.error)throw new Error(reply.message);
  }}/>;
}

function Wake({ctx,p}:{ctx:Controls;p:Person}){
  return <div>
    <p>Nothing keeps {p.name} unconscious any more. Give them a recovery roll, or decide it yourself.</p>
    <Task key={ctx.token} scope={ctx.scope} after={ctx.refresh} submit="Roll to wake up" action={f=>command(ctx.token,{op:"wake",actor:p.id,target:number(f,"target")})}>
      <label className="st-field">Number to reach<input className="st-control" name="target" type="number" step="any" required/></label></Task>
    <div className="tb-line"><Action ctx={ctx} label="Wake them up now" order={{op:"wake",actor:p.id}}/></div>
  </div>;
}

function Ruling({ctx,p,paused}:{ctx:Controls;p:Person;paused:boolean}){
  const [option,choose]=useState("");
  const [sent,mark]=useState<string>();
  const waiting=!!sent&&sent===ctx.token;
  function saved(){mark(ctx.token);choose("");ctx.refresh();}
  return <details><summary>Manage participant</summary>
    {waiting&&<small role="status">Saved. Updating the table…</small>}
    {paused&&<small>You can correct things while the fight is paused. Resume it for anything else.</small>}
    <label className="st-field">Change<select className="st-control" disabled={waiting} value={option} onChange={e=>choose(e.target.value)}>
      <option value="">Choose a change</option>
      {!paused&&<><option value="offer">Offer a ruled action</option><option value="sourceRule">Set missing costs or checks</option></>}
      <option value="grappling">Supply missing Grappling target</option>
      <option value="hands">Review grappling hands</option>
      {p.held&&<option value="release">Release hold</option>}
      <option value="load">Set Movement with a load</option>
      <option value="side">Change sides</option>
      {p.state!=="Away"&&<option value="condition">Record incapacity, death or recovery</option>}
      {p.id>0&&p.state!=="Away"&&<option value="correct">Correct damage, Mana or conditions</option>}
      {p.state!=="Away"&&!paused&&p.state!=="dead"&&<option value="injure">Hurt by a fall, a fire or the like</option>}
      {p.state!=="Away"&&<option value="mend">Give Health back</option>}
      {p.id>0&&<option value="durability">Set the Durability of their gear</option>}
      {p.state!=="Away"&&!paused&&<option value="poison">Poison</option>}
      {!!p.detail?.poisons.length&&<option value="cure">Cure a poison</option>}
      {p.state!=="Away"&&<option value="affect">Give a bonus, penalty or condition</option>}
      {!!p.detail?.lasting.length&&<option value="unaffect">Take off a bonus, penalty or condition</option>}
      {!!p.detail?.used.length&&<option value="giveBack">Give back a used ability</option>}
      <option value="balance">Correct Initiative</option><option value="freeze">Paralyze</option>
      <option value="recover">Recover from paralysis</option>
      {!paused&&!p.player&&p.id>0&&p.state!=="Gave up"&&<option value="yield">Gives up</option>}
      {!paused&&<><option value="leave">Confirm departure</option><option value="return">{p.state==="Gave up"?"Fights again":"Return to combat"}</option></>}</select></label>
    {option==="side"?<div className="tb-line">{(["ally","enemy","neutral"] as const).filter(side=>side!==p.side).map(side=>
      <Action key={side} ctx={{...ctx,refresh:saved}} label={side==="ally"?"Make an ally":side==="enemy"?"Make an enemy":"Belongs to neither side"} order={{op:"side",actor:p.id,side}}/>)}</div>:option==="correct"?<Corrections key={ctx.token} {...ctx} actor={p.id} refresh={saved}/>:option==="injure"||option==="mend"?<WoundsForm key={option+ctx.token} {...ctx} what={option} actor={p.id} refresh={saved}/>:option==="durability"?<DurabilityForm key={option+ctx.token} {...ctx} actor={p.id} refresh={saved}/>:option==="sourceRule"?<SourceRules key={ctx.token} {...ctx} actor={p.id}/>:option&&<Task key={option} scope={ctx.scope} after={saved} submit="Record change" action={f=>({kind:"battle",token:ctx.token,order:{actor:p.id,op:option,reason:value(f,"reason"),
      ...option==="condition"?{status:value(f,"condition"),treatment:value(f,"condition")==="incapacitated"?value(f,"treatment"):undefined}:option==="hands"?{hands:value(f,"hands")}:option==="load"?{movement:value(f,"movement")===""?null:number(f,"movement")}:option==="freeze"?{aware:f.has("aware")}:option==="recover"?{mayStop:f.has("stop")}:
        option==="balance"||option==="grappling"?{value:number(f,"value")}:option==="offer"?{label:value(f,"label"),cost:number(f,"cost")}:option==="cure"?{poison:number(f,"poison")}:option==="giveBack"?{use:number(f,"use")}:option==="unaffect"?{effect:value(f,"effect")}:option==="affect"?lastingFrom(f):
        option==="poison"?{name:value(f,"name"),amount:number(f,"amount"),every:value(f,"every"),times:number(f,"times"),first:value(f,"first"),location:value(f,"location")===""?undefined:number(f,"location"),checked:f.has("checked")}:{}}})}>
      {option==="offer"&&<><Prompt label="What can they do?" name="label" required/><label className="st-field">Initiative cost<input className="st-control" type="number" min="0" step="any" name="cost" required/></label></>}
      {option==="condition"&&<>
        <label className="st-field">Condition<select name="condition" required defaultValue="" className="st-control">
          <option value="">Choose an outcome</option><option value="incapacitated">Incapacitated</option>
          <option value="able">Recovered from incapacity</option><option value="dead">Confirmed dead</option></select></label>
        <label className="st-field">If incapacitated<select name="treatment" defaultValue="" className="st-control">
          <option value="">Choose how to treat Initiative</option>
          <option value="preserve">Keep current balance</option><option value="zero">Clear positive Initiative and retain debt</option>
        </select></label>
        <small>Incapacity ends unfinished work. Use Paralyze for work that can resume. Death requires a revival effect to reverse.</small>
      </>}
      {option==="cure"&&<label className="st-field">Which poison ends<select name="poison" className="st-control" required>
        {p.detail?.poisons.map(poison=><option key={poison.id} value={poison.id}>{poison.name} · {poison.about}</option>)}</select></label>}
      {option==="giveBack"&&<label className="st-field">Which one<select name="use" className="st-control" required>
        {p.detail?.used.map(u=><option key={u.id} value={u.id}>{u.name} · used in Round {u.round}</option>)}</select></label>}
      {option==="affect"&&<LastingFields/>}
      {option==="unaffect"&&<label className="st-field">What ends<select name="effect" className="st-control" required>
        {p.detail?.lasting.map(e=><option key={e.key} value={e.key}>{lastingLine(e)}</option>)}</select></label>}
      {option==="poison"&&<>
        <Prompt label="Name of the poison" name="name" limit={120} required/>
        <div className="tb-line">
          <label className="st-field">Damage each time<input name="amount" type="number" min={0} step="any" className="st-control" required/></label>
          <label className="st-field">How many times<input name="times" type="number" min={1} max={1000} className="st-control" required/></label></div>
        <div className="tb-line">
          <label className="st-field">How often<select name="every" className="st-control"><option value="combat-rounds">Each Round</option><option value="combat-steps">Each Initiative step</option></select></label>
          <label className="st-field">Starts<select name="first" className="st-control"><option value="immediate">Now</option><option value="next-interval">Next time</option></select></label></div>
        <label className="st-field">Where<select name="location" className="st-control"><option value="">Every part of the body</option>
            {Array.from({length:10},(_,i)=><option key={i} value={i}>Hit location {i}</option>)}</select></label>
        <small>The damage you enter is the damage they take. Armor and resistance are not taken off again.</small>
        <label><input type="checkbox" name="checked"/> I have counted what helps against poison, and any poison they already have</label></>}
      {option==="hands"&&<label className="st-field">Hands required<select name="hands" className="st-control" required defaultValue="">
        <option value="">Choose</option><option value="one-handed">One</option><option value="two-handed">Two</option></select></label>}
      {option==="load"&&<label className="st-field">Movement left, in percent<input name="movement" type="number" min={0} max={100} step="any" className="st-control" placeholder="Leave empty to use what is recorded"/></label>}
      {option==="grappling"&&<label className="st-field">Grappling roll target<input name="value" type="number" step="any" className="st-control" required/></label>}
      {option==="balance"&&<label className="st-field">New balance<input className="st-control" name="value" type="number" step="any" required/></label>}
      {option==="yield"&&<small>They stay where they are, and you can still give their award. What they were doing ends. What is already on its way to them still lands.</small>}
      {option==="freeze"&&<label><input type="checkbox" name="aware"/> Conscious and aware</label>}
      {option==="recover"&&<><small>In the Round it began, they go on with the Initiative they had left. Paralyzed since before this Round, they get half their normal Initiative.</small>
        <label><input type="checkbox" name="stop"/> Physically able to stop</label></>}
      <Explanation/>
    </Task>}
    {!p.player&&<Action ctx={ctx} label={p.hidden?"Reveal":"Conceal"} order={{op:"reveal",actor:p.id,visible:!!p.hidden}}/>}
  </details>;
}

/** What waits for the one who is looking, by what it is and its number. */
function questions(b:Active){
  const own=b.responses.filter(r=>b.setup?r.review||r.controls:r.controls&&!r.review).map(r=>"answer"+r.id);
  return !b.setup?own:[...own,...b.strains?.map(s=>"strain"+s.id)??[],...b.costs?.map(r=>"cost"+r.id)??[],...b.asks?.map(r=>"ask"+r.id)??[],
    ...b.distances?.map(r=>"distance"+r.id)??[],...b.outcomes.map(o=>"outcome"+o.work)];
}
/** Brings a new question into view. Only this window scrolls, and not while somebody is writing in it. */
function useQuestions(waiting:string){
  const box=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const asks=box.current,panel=asks?.closest<HTMLElement>(".tb-panel");
    if(!waiting||!asks||!panel||panel.contains(document.activeElement)&&document.activeElement!.matches("input,textarea,select"))return;
    const shown=panel.getBoundingClientRect(),at=asks.getBoundingClientRect();
    if(at.top>=shown.top&&Math.min(at.bottom,at.top+140)<=shown.bottom)return;
    panel.scrollTo({top:panel.scrollTop+at.top-shown.top-12,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  },[waiting]);
  return box;
}

export function BattlePanel({scope,data,refresh,preview,plan,follow}:{follow:(id:number)=>void;plan:Planner;scope:AtTable;data:Table;refresh:()=>void;preview:boolean}){
  const [opened,open]=useState<boolean>();
  const [focus,inspect]=useState<number>();
  const b=data.battle;
  const falls=useFalls(b?.kind==="battle"?b.falls:[]);
  const asked=b?.kind==="battle"&&!b.paused&&!preview?questions(b):[];
  const box=useQuestions(opened===false?"":asked.join());
  if(!b)return !preview&&scope.player?<Archive scope={scope}/>:null;
  if(b.kind==="waiting"){
    if(scope.player||preview)return <small>Exploration is on hold. Your place is saved.</small>;
    const id=b.resume;
    return id?<button type="button" className="st-button" onClick={()=>follow(id)}>Return to combat</button>:
      b.elsewhere.length?<div><Elsewhere scope={scope} fights={b.elsewhere}/><small>This Scene waits until that fight is finished. To play here first, open it and set it aside.</small></div>:
      <small>Combat is elsewhere. Check the map focus.</small>;
  }
  const ctx={scope,token:b.token,refresh};
  const p=b.kind==="battle"?(b.participants.find(a=>a.id===focus)??b.participants.find(a=>a.own)??b.participants.find(a=>a.current)??b.participants[0]):undefined;
  const expanded=opened??b.kind==="battle";
  return <>
    {b.kind==="setup"&&!expanded&&!preview&&<Archive scope={scope}/>}
    <button className="st-button" aria-expanded={expanded} onClick={()=>open(!expanded)}>{b.kind==="setup"?"Start a fight":"Combat · Round "+b.round+(asked.length&&!expanded?" · your answer is needed":"")+(falls.length?" · "+falls.length+(falls.length===1?" message":" messages"):"")}</button>
    {expanded&&<CardPanel className="tb-panel" data-aiming={plan.aiming||undefined} aria-label="Combat controls" onKeyDown={e=>{if(e.key==="Escape")open(false);}}>
      <div className="tb-line"><strong>{b.kind==="setup"?"New encounter":b.title}</strong>
        <button className="st-button" onClick={()=>open(false)}>Minimize</button></div>
      <Elsewhere scope={scope} fights={b.elsewhere}/>
      {b.kind==="setup"?<Roster data={data} ctx={ctx} setup={b.setup}/>:<>
        <div className="tb-line"><strong>Round {b.round} · Initiative {b.point}</strong>{b.paused&&<b>{b.aside?"Set aside":"Paused"}</b>}
          {b.setup&&<Action ctx={ctx} order={{op:"pause",paused:!b.paused}} label={b.paused?"Resume fight":"Pause fight"}/>}</div>
        {b.aside&&<p>This fight is set aside. Nothing in it moves on, and it will go on from exactly here.</p>}
        {b.aside&&!scope.player&&!preview&&<div className="tb-line"><Action ctx={ctx} order={{op:"takeUp"}} label="Come back to this fight" disabled={b.elsewhere.some(f=>!f.aside)}/></div>}
        {b.setup&&<details><summary>Set this fight aside</summary>
          <p>To play another Scene first. Initiative, unfinished actions, wounds and poisons all wait, and so does everyone in this Scene. Another Scene can have its own fight meanwhile.</p>
          <div className="tb-line"><Action ctx={ctx} order={{op:"setAside"}} label="Set it aside"/></div></details>}
        <Falls falls={falls} own={b.participants.find(a=>a.own)?.id} preview={preview} show={id=>{plan.cancel();inspect(id);}}/>
        {!preview&&!!b.rolls.length&&<FightRolls scope={scope} table={b} refresh={refresh}/>}
        {!preview&&!b.paused&&<SecondRolls scope={scope} refresh={refresh}/>}
        <div className="tb-list">{b.participants.map(a=><button className="st-button" key={a.id} onClick={()=>{plan.cancel();inspect(a.id);}} aria-pressed={p?.id===a.id}>
          <span>{a.current?"▶ ":""}{a.name}{a.hidden?" · hidden":""}</span><strong>{a.initiative??a.state}</strong></button>)}</div>
        {!preview&&!b.ended&&!b.aside&&<Automation table={b} refresh={refresh} scope={scope}/>}
        <div className="tb-asks" ref={box}>
          {!preview&&!b.paused&&b.setup&&b.responses.some(r=>r.bystander)&&<div className="tb-line">
            <span>Could step in: {[...new Set(b.responses.filter(r=>r.bystander).map(r=>r.name))].join(", ")}</span>
            <Action ctx={ctx} order={{op:"nobodyElse"}} label="Nobody else steps in"/></div>}
          {!preview&&!b.paused&&b.responses.map(r=><Response key={b.token+r.id} table={b} request={r} plan={plan} scope={scope} refresh={refresh}/>)}
          {b.setup&&!b.aside&&<Strains scope={scope} table={b} refresh={refresh}/>}
          {b.setup&&!b.paused&&<CostDecisions scope={scope} table={b} refresh={refresh}/>}
          {b.setup&&!b.paused&&<DeedRequests scope={scope} table={b} refresh={refresh}/>}
          {b.setup&&!b.paused&&<Distances scope={scope} table={b} refresh={refresh} grid={plan.grid}/>}
          {!preview&&!b.paused&&<Going scope={scope} table={b} refresh={refresh}/>}
          {b.setup&&!b.paused&&<Outcomes scope={scope} table={b} refresh={refresh} grid={plan.grid}/>}
        </div>
        {p&&<fieldset disabled={preview||b.paused&&!b.setup} key={p.id}><Inspect plan={plan} ctx={ctx} p={p} b={b}/></fieldset>}
        {b.setup&&!b.paused&&<>
          {b.rulings?.map(r=><Task key={r.work} scope={scope} submit="Record outcome" after={refresh}
            action={f=>command(ctx.token,{op:"grip",work:r.work,success:value(f,"outcome")==="yes",reason:value(f,"reason")})}>
            <strong>{r.action} · {b.participants.find(p=>p.id===r.by)?.name} against {b.participants.find(p=>p.id===r.against)?.name}</strong>
            <p>{r.reason}</p><label className="st-field">Outcome<select aria-label="Outcome" className="st-control" name="outcome" required defaultValue="">
              <option value="">Choose the result</option><option value="yes">Succeeded</option><option value="no">Failed</option></select></label>
            <Explanation/></Task>)}
          {b.locked&&<details><summary>Reopen simultaneous choices</summary>
            <Task scope={scope} submit="Reopen choices" after={refresh} action={f=>command(ctx.token,{op:"reset",reason:value(f,"reason")})}>
              <p>Discard the sealed choices without revealing or spending them.</p><Explanation/></Task></details>}
          {b.conflict&&<Task scope={scope} submit="Resolve tie" after={refresh} action={f=>command(ctx.token,{op:"award",actor:number(f,"actor"),reason:value(f,"reason")})}>
            <label className="st-field">Tied claim · who takes the square?<select name="actor" className="st-control" required defaultValue="">
              <option value="">Choose a participant</option>
              {b.participants.filter(a=>b.conflict?.includes(a.id)).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            <Explanation/></Task>}
          {!b.ended&&<><div className="tb-line">
            <Action ctx={ctx} label="Advance Initiative" order={{op:"step"}} disabled={b.next!=="Advance"}/>
            <Action ctx={ctx} label="Next Round" order={{op:"round"}} disabled={b.next!=="Round"}/></div>
            <details><summary>Bring in more</summary><Roster data={data} setup={b.setup} b={b} ctx={ctx}/></details></>}
          {b.ended&&b.next==="Choose"&&<p>Resolve outstanding actions before returning to exploration.</p>}
          {b.ended&&b.next==="Advance"&&<Action ctx={ctx} label="Advance continued actions" order={{op:"step"}}/>}
          {b.ended&&b.next==="Reconcile"&&<Rewards settings={b.automation!.settings} scope={scope} token={b.token} key={b.token} refresh={refresh}/>}
          <details key={b.ended?"reconcile":"finish"}><summary>{b.ended?"Reconcile and return to exploration":"End encounter"}</summary>
            <Task scope={scope} disabled={b.ended&&b.next!=="Reconcile"} after={()=>{if(b.ended)open(false);refresh();}} submit={b.ended?"Resume exploration":"End combat"}
              action={f=>command(b.token,{op:b.ended?"reconcile":"finish",reason:value(f,"reason")})}>
              <p>{b.ended?"Finish any awards first. Resume everyone together, keeping positions, items and injuries.":"Stop new actions. Review unfinished actions, rewards and loot before returning to exploration."}</p>
              <Explanation/></Task></details>
        </>}
        <details><summary>Play by play</summary><History events={b.events}/></details>
      </>}
    </CardPanel>}
  </>;
}
