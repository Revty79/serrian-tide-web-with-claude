import "server-only";
import {readCharacterEquipmentStateInTransaction} from "@/features/items/equipment-state-service";
import {handsLeft,handsNeeded} from "@/features/tabletop-operations/combat-injury-timing";
import {readTimingLimbsInTransaction} from "@/features/tabletop-operations/combat-injury-timing-service";
import type {Tx} from "@/features/tabletop-session/authority";
import type {Actor,Battle} from "./state";

/** How many of their hands hold someone. */
export const holding=(b:Battle,a:Actor)=>b.actors.filter(p=>p.heldBy===a.id&&!p.absent).length*(a.hands==="two-handed"?2:1);

/** Whether someone has a working hand that holds neither a weapon nor anybody. */
export async function freeHand(tx:Tx,b:Battle,a:Actor){
  const {wieldedWeapons}=await readCharacterEquipmentStateInTransaction(tx,a.id);
  const held=wieldedWeapons.reduce((sum,w)=>sum+w.activeQuantity*(handsNeeded(w.handedness)??1),0);
  return handsLeft("one-handed",await readTimingLimbsInTransaction(tx,b.encounter,a.id,true),holding(b,a)+held);
}
