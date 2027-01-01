"use client";
import {useState} from "react";
import {Sources,skillSource} from "@/features/tabletop-environment/discovery";
import {Task} from "@/features/tabletop-session/controls";
import type {AtTable} from "@/features/tabletop-session/commands";
import type {Activity} from "./projection";
import {modes,type Mode} from "./model";

type Manager=NonNullable<Activity["manager"]>;
type Event=Manager["events"][number];
type Props={scope:AtTable;refresh:()=>void;m:Manager;party?:{id:number;name:string}[]};

export const modeLabel:Record<Mode,string>={review:"Assisted",automatic:"Automatic",manual:"Manual"};
const modeText:Record<Mode,string>={
  review:"Traps, doors, chests and other important actions wait for you. Reading, looking and walking stay free.",
  automatic:"What you prepared happens at once. Anything you set to Assisted still waits.",
  manual:"Requests wait and you tell the outcome yourself. Traps do nothing until you trigger them.",
};
const causes:Record<Event["trigger"],string>={
  warning:"Noticed something in time and stands outside it",
  entry:"Stepped into it. Nothing has happened yet",
  activate:"Wants to set it off",
  applied:"It has taken effect. They wait here",
};
type Choice="resolve"|"modify"|"resume"|"cancel"|"dismiss"|"reveal"|"reaction"|"roll";
const choices:Record<Choice,string>={
  resolve:"Apply its effect",modify:"Apply it with other damage",resume:"Let them go on",cancel:"End their route here",
  dismiss:"Set this aside",reveal:"Reveal it to them",reaction:"Ask what they do",roll:"Ask for a private check",
};
const reasons:Partial<Record<Choice,[title:string,text:string]>>={
  reveal:["What they notice",""],reaction:["Message to this Player","You have a moment to react. What do you do?"],roll:["What the check is for",""],
};

function Decision({e,scope,refresh,party}:Omit<Props,"m">&{e:Event}){
  const pending=e.trigger==="entry"||e.trigger==="activate";
  const [choice,choose]=useState<Choice>(pending?"modify":"reveal");
  const order=(choice:Choice,reason:unknown,more={})=>({kind:"hazard",order:{op:"adjudicate",event:e.id,choice,reason,...more}});
  const options=(Object.keys(choices) as Choice[]).filter(k=>(pending||k!=="resolve"&&k!=="modify")&&(k!=="roll"||!e.batch));
  const [title,text]=reasons[choice]??["Reason for the record",""];
  return <li>
    <strong>{party?.find(p=>p.id===e.actor.id)?.name??"Former participant"} · {e.name}</strong>
    <p>{causes[e.trigger]} · {e.at.x}, {e.at.y}</p>
    {e.reason&&<p>{e.reason}</p>}
    <small>{e.kind} · {e.damage?e.damage+" damage prepared":"No damage prepared. You tell the consequence."}
      {e.roll?" · Secret roll #"+e.roll:""}{e.batch?" · Check requested, see Checks":""}{e.reaction?" · Asked for a reaction":""}</small>
    <div className="tt-verbs">
      {pending&&<Task scope={scope} guard={false} after={refresh} submit={choices.resolve} action={order("resolve","Applied as prepared")}/>}
      <Task scope={scope} guard={false} after={refresh} submit={choices.resume} action={order("resume","Released")}/>
    </div>
    <details><summary>More choices</summary>
      <Task key={choice} scope={scope} guard={false} after={refresh} submit={choices[choice]} action={f=>order(choice,f.get("reason"),
        {damage:choice==="modify"?Number(f.get("damage"))||undefined:undefined,check:choice==="roll"?skillSource(f):undefined})}>
        <>
        <label className="st-field">Decision<select className="st-control" value={choice} onChange={o=>choose(o.target.value as Choice)}>
          {options.map(k=><option key={k} value={k}>{choices[k]}</option>)}
        </select></label>
        {choice==="modify"&&<label className="st-field">Damage after defenses (blank for none)
          <input className="st-control" name="damage" type="number" min="1" defaultValue={e.damage}/></label>}
        {choice==="roll"&&<Sources scope={scope}/>}
        <label className="st-field">{title}<input className="st-control" name="reason" maxLength={500} defaultValue={text} required/></label>
        </>
      </Task>
    </details>
  </li>;
}
/** What waits for the G.O.D., in the order it happened. */
export function Decisions({m,...p}:Props){
  if(!m.events.length)return null;
  return <section className="tt-decisions" aria-label="Movement on hold">
    <h3>Movement on hold</h3>
    <ol>{m.events.map(e=><Decision key={e.id+e.trigger} e={e} {...p}/>)}</ol>
  </section>;
}

export function Settings({m:{control},scope,disabled,refresh}:Omit<Props,"party">&{disabled:boolean}){
  const [mode,choose]=useState(control.mode);
  return <details><summary>Interaction settings · {modeLabel[control.mode]}</summary>
    <Task scope={scope} disabled={disabled} after={refresh} submit="Save settings" action={f=>({kind:"interact",operation:{op:"mode",mode,
      passive:f.has("passive"),campaign:f.has("campaign"),expected:control.version,policy:control.policy}})}>
      <>
      <label className="st-field">Handle interactions<select className="st-control" value={mode} onChange={e=>choose(e.target.value as Mode)}>
        {modes.map(k=><option key={k} value={k}>{modeLabel[k]}</option>)}
      </select></label>
      <small>{modeText[mode]}</small>
      <label><input type="checkbox" name="passive" defaultChecked={control.passive}/> Check for danger before entry</label>
      <small>One secret Perception roll for each hidden danger, just before someone steps into it. Wisdom counts without Perception.
        Discoveries that roll on sight also need this.</small>
      <label><input type="checkbox" name="campaign"/> Make this the Campaign default</label>
      </>
    </Task>
  </details>;
}
