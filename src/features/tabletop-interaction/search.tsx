"use client";
import {Task} from "@/features/tabletop-session/controls";
import type {AtTable} from "@/features/tabletop-session/commands";
import type {Point,Selection} from "@/features/tabletop-map/model";
import type {Search} from "@/features/tabletop-environment/discovery-model";

type Place=Pick<Search,"target"|"area"|"ahead">;
/** Looks for anything hidden. The answer never tells whether there was something to find. */
export function SearchFor({scope,disabled,selection,step,submit,refresh,...place}:Place&{scope:AtTable;disabled?:boolean;
  selection?:Selection;step?:number;submit:string;refresh:()=>void}){
  return <Task scope={scope} disabled={disabled} guard={false} after={refresh} submit={submit}
    action={{kind:"interact",operation:{op:"discovery",order:{act:"search",pin:selection?.pin??0,step:step??0,...place}}}}/>;
}
/** One square, everything between two squares, or the way to a square. */
export function SearchTool({points,close,...p}:{points:Point[];close:()=>void;scope:AtTable;disabled?:boolean;selection:Selection;step?:number;refresh:()=>void}){
  const [a,b]=points;
  const area=a&&{from:{x:Math.min(a.x,b?.x??a.x),y:Math.min(a.y,b?.y??a.y)},to:{x:Math.max(a.x,b?.x??a.x),y:Math.max(a.y,b?.y??a.y)}};
  return <div className="tt-placement">
    {!a?<p>Choose a square you can see.</p>:<div className="tt-verbs">
      <SearchFor {...p} submit={b?"Search this area":"Search this square"} area={area}/>
      {!b&&<SearchFor {...p} submit="Search the way there" ahead={a}/>}
      {!b&&<small>Choose a second square to search everything between them.</small>}
    </div>}
    <button className="st-button" type="button" onClick={close}>Close</button>
  </div>;
}
