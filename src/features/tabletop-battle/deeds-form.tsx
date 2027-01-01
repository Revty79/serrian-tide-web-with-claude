"use client";
import {useState} from "react";
import {Prompt,Task} from "@/features/tabletop-session/controls";
import type {AtTable} from "@/features/tabletop-session/commands";
import type {BattleView} from "./read";
import {reviewAction} from "./actions";

type Table=Extract<BattleView,{kind:"battle"}>;
type Controls={scope:AtTable;refresh:()=>void;table:Table};
type Offered=Extract<Awaited<ReturnType<typeof reviewAction>>,{kind:"deeds"}>;
const reasonIn=(f:FormData)=>String(f.get("reason")??"").trim()||undefined;
function Cost({usual}:{usual?:number}){
  return <label className="st-field">Initiative cost<input className="st-control" name="cost" type="number" min={0} step="any" required defaultValue={usual}/>
    <small>{usual===undefined?"No rule gives one, so you decide. ":"This is what you last said. "}Zero makes it free.</small></label>;
}

/** A door, a thing on the ground, something handed over or traded, or another Form. The G.O.D. says what it costs, and then it is one of their actions. */
export function Deeds({scope,table,refresh,actor}:Controls&{actor:Table["participants"][number]}){
  const [offered,show]=useState<Offered>();
  const [key,select]=useState("");
  const [thing,hand]=useState("");
  const [busy,wait]=useState(false);
  const [error,warn]=useState("");
  const mine=table.asks?.find(r=>r.actor===actor.id);
  const option=offered?.options.find(o=>o.key===key);
  const bag=offered?.bag.filter(i=>option?.carried==="any"||!i.own)??[],item=bag.find(i=>i.item+"/"+i.instance===thing);
  const max=option?.carried?item?.quantity??1:option?.max??1,decides=!!table.setup;
  async function look(){
    wait(true);warn("");
    try{
      const data=await reviewAction({...scope,token:table.token,actor:actor.id,deeds:true});
      if(data.kind==="deeds")show(data);
      else warn(data.kind==="error"?data.message:"Look again.");
    }catch{warn("Reconnect to see what else you can do.");}
    finally{wait(false);}
  }
  const close=()=>{show(undefined);select("");hand("");warn("");};
  return <div className="tb-inspect">
    {mine&&<p role="status">{mine.declined?"Not now · "+mine.label+" · "+mine.declined:"Waiting for your G.O.D. · "+mine.label}</p>}
    {!offered?<button className="st-button" disabled={busy} onClick={()=>void look()}>Other actions</button>:<>
      {!offered.options.length?<p>Nothing else is within reach.</p>:
      <Task scope={scope} after={()=>{close();refresh();}} disabled={!option||!!option.blocked||!!option.carried&&!item}
        submit={decides?"Allow this":option&&option.cost!==undefined&&!option.confirm?.length?"Get ready":"Ask your G.O.D."}
        action={f=>({kind:"battle",token:table.token,order:{op:"ask",actor:actor.id,key,
          ...option?.carried?{cargo:{item:item?.item,instance:item?.instance,amount:Number(f.get("quantity")??1)}}:{amount:Number(f.get("quantity")??1)},
          ...decides?{cost:f.has("cost")?Number(f.get("cost")):undefined,reason:reasonIn(f)}:{}}})}>
        <label className="st-field">Other action<select className="st-control" required value={key} onChange={e=>{select(e.target.value);hand("");}}>
          <option value="">Choose what to do</option>
          {(["Around you","Hand over","Trade","Form"] as const).map(group=>{
            const some=offered.options.filter(o=>o.group===group);
            return !!some.length&&<optgroup key={group} label={group}>{some.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}</optgroup>;
          })}</select></label>
        {option?.carried&&<label className="st-field">What<select className="st-control" required value={thing} onChange={e=>hand(e.target.value)}>
          <option value="">Choose what they carry</option>
          {bag.map(i=><option key={i.item+"/"+i.instance} value={i.item+"/"+i.instance}>{i.label}{i.instance?" · #"+i.instance:" × "+i.quantity}</option>)}</select></label>}
        {max>1&&<label key={key+thing} className="st-field">How many<input className="st-control" name="quantity" type="number" min={1} max={max} step={1} required defaultValue={1}/></label>}
        {option?.blocked&&<p>{option.blocked}</p>}
        {option&&!option.blocked&&<>
          {option.cost!==undefined&&<p>{option.cost?option.cost+" Initiative":"Free"}</p>}
          {!!option.confirm?.length&&<p>{decides?"You confirm":"Your G.O.D. confirms"}: {option.confirm.join(" · ")}</p>}
          {decides&&option.cost===undefined&&<Cost key={key} usual={option.usual}/>}
          {decides&&<Prompt label="Note for the record" name="reason" limit={600}/>}
        </>}
      </Task>}
      <button className="st-button" onClick={close}>Close other actions</button></>}
    {error&&<small role="alert">{error}</small>}
  </div>;
}

/** What Players asked for. Nothing happens yet: once it is allowed, they choose it and its Initiative runs. */
export function DeedRequests({scope,table,refresh}:Controls){
  return table.asks?.map(({id,actor,label,cost,confirm,usual})=>{
    const order=(allow:boolean,f:FormData)=>({kind:"battle" as const,token:table.token,order:{op:"allow" as const,request:id,allow,reason:reasonIn(f),cost:f.has("cost")?Number(f.get("cost")):undefined}});
    return <div className="tb-inspect" key={id}>
      <strong>{table.participants.find(a=>a.id===actor)?.name} asks · {label}</strong>
      <Task scope={scope} after={refresh} submit="Allow" action={f=>order(true,f)}>
        {cost===undefined?<Cost usual={usual}/>:<p>{cost?cost+" Initiative":"Free"}</p>}
        {!!confirm?.length&&<p>You confirm: {confirm.join(" · ")}</p>}
        <Prompt label="Note for the record" name="reason" limit={600}/></Task>
      <details><summary>Decline</summary><Task scope={scope} after={refresh} submit="Decline" action={f=>order(false,f)}>
        <Prompt label="Why not? They can read this" name="reason" limit={600}/></Task></details>
    </div>;
  });
}
