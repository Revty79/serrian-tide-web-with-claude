import type {AreaShape} from "@/features/spell-construction/area-shape";
import {stepVector} from "@/features/tabletop-map/travel";
import type {Point} from "@/features/tabletop-map/model";
import type {Picked} from "./state";

/** Where a Spell's area starts, and the square a cone, line or wall points at. */
export type Spot={at:Point;toward?:Point};
export type Grid={width:number;height:number;wrap:boolean;feet:number};
export type Standing={id:number;at?:Point;width:number;height:number};

export const directed=(shape:AreaShape)=>["cone","line","wall"].includes(shape.kind);

/** Tests a square by its steps from where the area starts. Undefined while a size or a direction is missing.
 * Distances run between the middles of squares. A line or wall is one square wide.
 * What starts at the caster's own square ("own") leaves that square out. */
export function covers(shape:AreaShape,{at,toward}:Spot,grid:Grid,own:boolean,size?:number):((step:Point)=>boolean)|undefined{
  const far=({x,y}:Point)=>Math.hypot(x,y)*grid.feet;
  const slack=1e-6;
  if(shape.missing&&!size)return;
  if(shape.kind==="radius"||shape.kind==="zone"){
    const reach=shape.feet??size!;
    return step=>far(step)<=reach+slack;
  }
  const v=toward&&stepVector(at,toward,grid.width,grid.wrap);
  if(!v||!v.x&&!v.y)return;
  const length=shape.feet!;
  if(shape.kind==="cone"){
    const middle=Math.atan2(v.y,v.x),half=size!*Math.PI/360;
    return step=>{
      if(!step.x&&!step.y)return !own;
      const turn=Math.abs(Math.atan2(step.y,step.x)-middle);
      return far(step)<=length+slack&&Math.min(turn,2*Math.PI-turn)<=half+slack;
    };
  }
  const count=Math.max(Math.abs(v.x),Math.abs(v.y));
  const squares=new Set<string>();
  for(let i=own?1:0;;i++){
    const step={x:Math.round(i*v.x/count),y:Math.round(i*v.y/count)};
    if(own?far(step)>length+slack:far(step)>=length-slack)break;
    squares.add(step.x+","+step.y);
  }
  return ({x,y})=>squares.has(x+","+y);
}

/** Everyone standing in the area, whole footprints counted. */
export function reached<T extends Standing>(people:T[],caster:Standing,shape:AreaShape,spot:Spot,grid:Grid,size?:number):T[]|undefined{
  const own=!!caster.at&&caster.at.x===spot.at.x&&caster.at.y===spot.at.y;
  const inside=covers(shape,spot,grid,own,size);
  if(!inside)return;
  return people.filter(p=>{
    if(!p.at||own&&directed(shape)&&p.id===caster.id)return false;
    for(let i=0;i<p.width;i++)for(let j=0;j<p.height;j++){
      const x=p.at.x+i;
      if(inside(stepVector(spot.at,{x:grid.wrap?x%grid.width:x,y:p.at.y+j},grid.width,grid.wrap)))return true;
    }
    return false;
  });
}

/** Who an area reaches once the people the caster left out or added count. */
export function adjusted<T extends {id:number}>(inside:T[],present:T[],{leaveOut,add}:Picked={}):T[]{
  return present.filter(p=>!leaveOut?.includes(p.id)&&(inside.includes(p)||!!add?.some(a=>a.id===p.id)));
}

/** The covered squares as steps from the start, for drawing. */
export function squares(shape:AreaShape,spot:Spot,grid:Grid,own:boolean,size?:number):Point[]{
  const inside=covers(shape,spot,grid,own,size);
  if(!inside)return [{x:0,y:0}];
  const reach=Math.min(64,Math.ceil((shape.kind==="zone"?size!:shape.feet!)/grid.feet));
  const list:Point[]=[];
  for(let x=-reach;x<=reach;x++)for(let y=-reach;y<=reach;y++)if(inside({x,y}))list.push({x,y});
  return list;
}
