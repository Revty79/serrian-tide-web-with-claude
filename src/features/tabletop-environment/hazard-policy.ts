import type {Battle} from "@/features/tabletop-battle/state";
import type {Member} from "@/features/tabletop-session/authority";
import {includes,type Audience,type Scene} from "@/features/tabletop-interaction/model";
import {index,type Point,type Room,type Spot} from "@/features/tabletop-map/model";
import type {Terrain} from "@/features/tabletop-map/terrain";
import {stepVector} from "@/features/tabletop-map/travel";
import {inside,type Hazard,type Action} from "./hazard-model";

export const identity=({id,owner}:Audience)=>({id,owner});
export function grant(list:Audience[],m:Audience){
  if(!includes(list,m))list.push(identity(m));
}
export function known(h:Hazard,m:Audience){
  return !h.hidden||includes(h.readers,m);
}
export function contact(h:Hazard,p?:Spot,area?:Terrain,sight?:Set<number>){
  if(!h.field)return !p;
  if(!p||!area||!sight||p.map!==h.field.map)return false;
  const f=h.field;
  const x=Math.min(Math.max(p.x,f.from.x),f.to.x),y=Math.min(Math.max(p.y,f.from.y),f.to.y);
  const near=stepVector(p,{x,y},area.width,area.wrap(-1)!==-1);
  return Math.abs(near.x)<=1&&Math.abs(near.y)<=1&&sight.has(index({x,y},area.width));
}
export function allowed(data:Scene,map:string,who:Audience,p:Point){
  return !data.hazards?.some(h=>h.field?.map===map&&h.blocked&&h.state==="Armed"&&inside(h,p)&&!includes(h.bypassed,who));
}

export function overlap(h:Hazard,p:Point,footprint:{width:number;height:number}){
  return h.field&&p.x<=h.field.to.x&&p.y<=h.field.to.y&&p.x+footprint.width>h.field.from.x&&p.y+footprint.height>h.field.from.y;
}
// Anyone a hazard can reach: Characters, NPCs and Creatures alike. Without a map there is no position.
export type Standing=Audience&{map?:string;at?:Point;width:number;height:number};
export function occupants(h:Hazard,people:Standing[]){
  return people.filter(p=>h.field?p.map===h.field.map&&p.at&&overlap(h,p.at,p):!p.map);
}
export function standing(m:Audience,room?:Room):Standing[]{
  const p=room?.locations[m.id];
  if(room&&p?.owner!==m.owner)return [];
  return [{...identity(m),map:p?.map,at:p,width:1,height:1}];
}

// Outside a fight, an NPC stands where the G.O.D. placed them. Without a map, everyone in the Scene is close.
export function present(cast:Member[],scene:Scene,room?:Room):Standing[]{
  const found=new Map<number,Standing>();
  if(!room)for(const m of cast)if(m.npc)found.set(m.id,{id:m.id,owner:"",width:1,height:1});
  for(const t of scene.targets){
    const id=t.person?.npc??t.saved;
    if(id&&!!t.where===!!room)found.set(id,{id,owner:"",map:t.where?.map,at:t.where,width:t.width,height:t.height});
  }
  return [...cast.filter(m=>!m.npc).flatMap(m=>standing(m,room)),...found.values()];
}
export const fighters=(b:Pick<Battle,"actors"|"field">):Standing[]=>b.actors.filter(a=>!a.waiting&&!a.absent)
  .map(a=>({id:a.id,owner:a.player??"",map:b.field?.map,at:a.at,width:a.width,height:a.height}));

export function canHandle(h:Hazard,m:Audience,verb:Action){
  if(h.state==="Destroyed"||h.attempts.some(a=>a.verb===verb&&includes([a.actor],m)))return false;
  if(verb==="Examine"||verb==="Detect")return true;
  if(verb==="Reset")return h.state!=="Armed";
  return h.state==="Armed"&&!includes(h.bypassed,m);
}

export function reset(h:Hazard){
  h.state="Armed";h.bypassed=[];h.noticed=[];h.attempts=[];h.hits=0;
}
