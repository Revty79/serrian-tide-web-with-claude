import "server-only";
import {ensure,type Context,type Tx} from "@/features/tabletop-session/authority";
import {rollVisibility} from "./privacy";
import {physical} from "./state";

type Roller={id:number;player?:string|null};
/** Whether someone may type in what they threw with their own dice, and whether the G.O.D. confirms it first. The G.O.D. always may. */
export async function ownDice(tx:Tx,c:Context,{player}:Roller,confirmable=true){
  const mode=player?await physical(tx,c.session!,player):"allow";
  ensure(mode==="allow"||mode==="confirm"&&confirmable,"In this Session the site throws the dice for this.");
  return mode==="confirm";
}
/** The site throws the dice, or someone typed in what they threw with their own. */
export async function throwing(tx:Tx,c:Context,who:Roller,dice?:number){
  const visibility=await rollVisibility(tx,c.session!,who);
  return dice===undefined?{method:"random" as const,visibility}:{method:"entered" as const,enteredTotal:dice,visibility};
}
