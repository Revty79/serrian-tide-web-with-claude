"use client";
import {useState} from "react";
import {movementInjuryTiming,type TimingLimb} from "@/features/tabletop-operations/combat-injury-timing";
import {measurePath} from "@/features/tabletop-operations/tactical-path";
import {line} from "@/features/tabletop-map/travel";
import {index,type Point} from "@/features/tabletop-map/model";
import type {AreaShape} from "@/features/spell-construction/area-shape";
import {directed,type Grid,type Spot} from "./area";
import type {TableView} from "@/features/tabletop-map/read";

/** The area being placed. The Spell's own form asks for it and reads the answer. */
type Placing={key:string;group:string;actor:number;shape:AreaShape;centered:boolean;spots:Record<string,Partial<Spot>>;shapes:Record<string,AreaShape>};
/** Moving while dodging: which answer it belongs to, and how far they get. */
type Dodge={answer:number;feet:number;speed:number;limbs:TimingLimb[]};
type Draft={key:string;actor:number;path:Point[];dodge?:Dodge};
export function usePlanner(scope:string,data?:TableView|null){
  const [draft,set]=useState<Draft>();
  const [area,aim]=useState<Placing>();
  const map=data?.kind==="map"?data:undefined;
  const b=map?.battle?.kind==="battle"?map.battle:undefined;
  const key=scope+"/"+b?.token;
  const active=draft?.key===key?draft:undefined;
  const who=b?.participants.find(p=>p.id===active?.actor&&(active.dodge||p.options.some(o=>o.source==="move")));
  const path=active&&who?active.path:[];
  const origin=who?.at;
  const end=path.at(-1)??origin;
  const v=map?.terrain;
  function start(actor:number,dodge?:Dodge){aim(undefined);set({key,actor,path:[],dodge});}
  function cancel(){set(undefined);aim(undefined);}
  function pick(p:Point){
    if(!end||!active||!v||!who)return;
    const leg=line(end,p,v.width,v.wrap);
    if(leg.length&&path.length+leg.length<=128)set({...active,path:[...path,...leg]});
  }
  function nudge(dx:number,dy:number){
    if(!end||!v)return;
    const x=end.x+dx;
    pick({x:v.wrap?(x+v.width)%v.width:x,y:end.y+dy});
  }
  function undo(){if(active)set({...active,path:path.slice(0,-1)});}
  function preview(){
    const speed=active?.dodge?.speed??who?.detail?.speed;
    if(!v||!map||!who||!speed||!b?.feet||!origin||!path.length)return;
    const visible=new Set(v.personal);
    const blocked=new Set<number>();
    for(const t of map.tokens)if(t.id!==who.id)blocked.add(index(t,v.width));
    for(const p of b.participants)if(p.id!==who.id&&p.at&&p.state!=="Away"&&p.state!=="Arriving"){
      for(let i=0;i<p.width;i++)for(let j=0;j<p.height;j++)blocked.add(index({x:p.at.x+i,y:p.at.y+j},v.width));
    }
    try{
      const limbs=active?.dodge?.limbs??b.injuries[who.id]??[];
      const route=measurePath({width:v.width,height:v.height,wrap:v.wrap,feet:b.feet,footprint:{width:who.width,height:who.height},
        obstacles:[],clearCell(x,y){return visible.has(y*v.width+x)&&!blocked.has(y*v.width+x);}},
        [origin,...path],speed,limbs);
      return {...route,injury:movementInjuryTiming(route.feet/speed,limbs).explanation};
    }catch{return;}
  }

  const placing=area?.key===key?area:undefined;
  const caster=b?.participants.find(p=>p.id===placing?.actor);
  const spot=placing?.spots[placing.group];
  const pointing=!!placing&&directed(placing.shape)&&!!spot?.at&&!spot.toward;
  /** The next click on the map belongs to an area. */
  const aiming=!!placing?.group&&(!spot?.at||directed(placing.shape)&&!spot.toward);
  const grid:Grid|undefined=v&&b?.feet?{width:v.width,height:v.height,wrap:v.wrap,feet:b.feet}:undefined;
  function place(actor:number,g:{id:string;shape?:AreaShape;centered?:boolean}){
    const at=b?.participants.find(p=>p.id===actor)?.at;
    if(!g.shape||!at)return;
    set(undefined);
    const kept=placing?.actor===actor?placing:undefined;
    aim({key,actor,group:g.id,shape:g.shape,centered:!!g.centered,shapes:{...kept?.shapes,[g.id]:g.shape},
      spots:{...kept?.spots,[g.id]:g.centered?{at}:{}}});
  }
  /** The first square is where it starts. A cone, line or wall needs a second one to point at. */
  function put(p:Point){
    if(!placing?.group||!spot)return;
    const fixed=placing.centered||pointing,away=!!spot.at&&(p.x!==spot.at.x||p.y!==spot.at.y);
    const next=!fixed?{at:p}:directed(placing.shape)&&away?{...spot,toward:p}:spot;
    aim({...placing,spots:{...placing.spots,[placing.group]:next}});
  }
  function shift(dx:number,dy:number){
    if(!placing?.group||!spot||!v)return;
    const from=spot?.toward??spot?.at??caster?.at;
    if(!from)return;
    const x=from.x+dx,to={x:v.wrap?(x+v.width)%v.width:Math.min(v.width-1,Math.max(0,x)),y:Math.min(v.height-1,Math.max(0,from.y+dy))};
    aim({...placing,spots:{...placing.spots,[placing.group]:spot.toward||pointing?{...spot,toward:to}:placing.centered?spot:{at:to}}});
  }
  return {actor:who?.id,dodging:who&&active?.dodge,path,start,cancel,pick,nudge,undo,preview:preview(),end,
    grid,placing,pointing,aiming,place,put,shift,
    /** Keeps the area on the map while the action is reviewed. */
    hold:()=>{if(placing)aim({...placing,group:""});},settle:()=>aim(undefined)};
}
export type Planner=ReturnType<typeof usePlanner>;
