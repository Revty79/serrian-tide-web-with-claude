import {adjusted,reached,type Grid} from "./area";
import {actor,type Area,type Battle,type Picked} from "./state";

export const sizeKey=(g:Area)=>g.shape!.kind+"+"+g.shape!.steps;
/** Everyone in an area when it lands. The G.O.D. may name them instead, or give a size the rules
 * leave open, which then counts for the rest of the fight. Undefined when nobody can tell yet. */
export function landing(b:Battle,caster:number,g:Area,input:number[]|{size?:number},grid?:Grid,picked?:Picked){
  if(Array.isArray(input))return input;
  if(!grid||!g.shape||!g.spot)return;
  if(input.size&&g.shape.missing)(b.sizes??={})[sizeKey(g)]=input.size;
  const a=actor(b,caster);
  const spot=g.centered&&a.at?{...g.spot,at:a.at}:g.spot;
  const present=b.actors.filter(p=>!p.absent&&!p.waiting);
  const inside=reached(present,a,g.shape,spot,grid,b.sizes?.[sizeKey(g)]);
  return inside&&adjusted(inside,present,picked).map(p=>p.id);
}

/** Allies share the caster's side. A neutral participant is nobody's ally and nobody's enemy.
 * Someone the caster added counts as they said. */
export function stance(b:Battle,caster:number,picked?:Picked){
  const {side}=actor(b,caster);
  return (id:number)=>{
    const as=picked?.add?.find(a=>a.id===id)?.as;
    if(as)return as;
    const other=actor(b,id).side;
    return id===caster||other===side&&side!=="neutral"?"ally" as const:other==="neutral"||side==="neutral"?"neutral" as const:"enemy" as const;
  };
}
