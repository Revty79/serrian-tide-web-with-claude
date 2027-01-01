import {z} from "zod";
import {point,selection,type Point} from "@/features/tabletop-map/model";
import {modes,type Audience} from "@/features/tabletop-interaction/model";
import {method} from "./discovery-model";

const id=z.int().positive().max(2147483647);
const short=z.string().trim().min(1).max(100);
const note=z.string().trim().min(1).max(500);
const ref={id:z.uuid(),version:id};
export const categories=["Trap","Pressure plate","Fire","Gas","Flood","Collapse","Weather","Terrain","Encounter boundary","Notification area","Puzzle mechanism","Other"] as const;
export const verbs=["Examine","Detect","Avoid","Disarm","Bypass","Reset"] as const;
const add=z.strictObject({op:z.literal("add"),kind:z.enum(categories),control:z.enum(["default",...modes]).optional(),name:short,publicName:short,detail:note,reason:note,
  field:selection.extend({from:point,to:point}).strict().optional(),
  trigger:z.enum(["manual","entry","round"]),once:z.boolean(),hidden:z.boolean(),stop:z.boolean(),
  blocked:z.boolean(),reveal:z.boolean(),damage:id.max(1000000).optional(),location:z.int().min(0).max(9).optional(),
  check:method.optional(),tool:id.optional(),automatic:z.array(z.enum(verbs)).max(6),
  limit:id.max(10000).optional()});
const attempt=z.strictObject({op:z.literal("attempt"),...ref,verb:z.enum(verbs),step:z.int().nonnegative(),pin:z.int().nonnegative()});
const decide=z.strictObject({op:z.literal("manage"),...ref,
  decision:z.enum(["Trigger","Expose","Approve","Decline","Reset","Disarm","Destroy","Retire","Allow retry","Tick"]),
  character:id.optional(),reason:note});
// What a Character does with a danger they know: mark it for themselves, warn someone, or ask to set it off.
const share=z.strictObject({op:z.literal("share"),...ref,choice:z.enum(["mark","unmark","warn","activate"]),character:id.optional()});
const rulings=["resolve","modify","resume","cancel","dismiss","reveal","reaction","roll"] as const;
const adjudicate=z.strictObject({op:z.literal("adjudicate"),event:z.uuid(),choice:z.enum(rulings),reason:note,
  damage:id.max(1000000).optional(),check:method.optional()});
export const hazard=z.strictObject({kind:z.literal("hazard"),order:z.discriminatedUnion("op",[add,attempt,decide,share,adjudicate])});
export type Order=z.infer<typeof hazard>["order"];
export type Action=typeof verbs[number];
export type Event={actor:Audience;verb:Action;status:"Review"|"Failed"|"Allowed";roll?:number};
export type Hazard=Omit<z.infer<typeof add>,"op">&{id:string;by:string;version:number;state:"Armed"|"Triggered"|"Disarmed"|"Destroyed";
  attempts:Event[];bypassed:Audience[];readers:Audience[];hits:number;lastRound?:string;
  /** Who marked it on their own map, and whose senses were already tested on it. */
  marked?:Audience[];noticed?:Audience[]};
export function inside(h:Hazard,p:Point){
  const f=h.field;
  return f&&p.x>=f.from.x&&p.y>=f.from.y&&p.x<=f.to.x&&p.y<=f.to.y;
}
