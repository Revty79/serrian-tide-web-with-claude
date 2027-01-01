"use client";
import {useSyncExternalStore} from "react";
import type {BattleView} from "./read";

type Fall=Extract<BattleView,{kind:"battle"}>["falls"][number];
const store="serrian-tide:falls-read";
const listeners=new Set<()=>void>();
function listen(change:()=>void){listeners.add(change);return ()=>{listeners.delete(change);};}
const saved=()=>{try{return sessionStorage.getItem(store)??"[]";}catch{return "[]";}};
function read(ids:string[]){
  try{sessionStorage.setItem(store,JSON.stringify([...JSON.parse(saved()) as string[],...ids].slice(-500)));}catch{}
  for(const change of listeners)change();
}

/** The falls this person hasn't marked as read yet, in this browser window. */
export function useFalls(falls:Fall[]){
  const done=new Set(JSON.parse(useSyncExternalStore(listen,saved,()=>"[]")) as string[]);
  return falls.filter(f=>!done.has(f.id));
}

/** Who was knocked out, died or lost the use of a limb. It stays until it is marked as read. */
export function Falls({falls,own,preview,show}:{falls:Fall[];own?:number;preview:boolean;show:(id:number)=>void}){
  return falls.length>0&&<div className="tb-falls" role="status">
    {falls.map(f=><div key={f.id}>
      <p><strong>{f.actor===own?"You":f.name} · {f.title}</strong> {f.detail}</p>
      <div className="tb-line"><button type="button" className="st-button" onClick={()=>show(f.actor)}>Show {f.actor===own?"yourself":f.name}</button>
        {!preview&&<button type="button" className="st-button" onClick={()=>read([f.id])}>Mark as read</button>}</div></div>)}
    {!preview&&falls.length>1&&<button type="button" className="st-button" onClick={()=>read(falls.map(f=>f.id))}>Mark all {falls.length} as read</button>}
  </div>;
}
