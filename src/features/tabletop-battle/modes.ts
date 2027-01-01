import "server-only";
import {resolveInitiativeCapacityInTransaction,resolveInitiativeCapacityOptionsInTransaction} from "@/features/tabletop-operations/initiative-capacity-service";
import {ensure,type Context,type Tx} from "@/features/tabletop-session/authority";
import {actor,initiative,type Battle,type Locked} from "./state";

/** The other ways someone can move. None when the G.O.D. set their numbers for this fight. */
export async function otherModes(tx:Tx,c:Context,b:Battle,id:number){
  if(actor(b,id).ruling)return [];
  const now=initiative(b,id).movementMode;
  return (await resolveInitiativeCapacityOptionsInTransaction(tx,id,c.campaign)).movementModes.filter(m=>m.movementMode!==now&&m.baseMovement>0&&m.normalTotalInitiative>0);
}

export async function planModes(tx:Tx,c:Context,b:Battle,group:Locked[]){
  for(const d of group){
    if(d.pick.source!=="mode"){ensure(!d.pick.mode);continue;}
    const mode=(await otherModes(tx,c,b,d.actor)).find(m=>m.movementMode===d.pick.mode)?.movementMode;
    ensure(mode,"Choose another way to move.");
    d.mode=await resolveInitiativeCapacityInTransaction(tx,d.actor,c.campaign,mode);
  }
}

/** Whoever changed how they move gets the Initiative of the new way from this Round on. */
export async function newPools(tx:Tx,c:Context,b:Battle){
  for(const a of b.actors){
    if(!a.newPool)continue;
    delete a.newPool;
    const mode=(await resolveInitiativeCapacityOptionsInTransaction(tx,a.id,c.campaign)).movementModes.find(m=>m.movementMode===initiative(b,a.id).movementMode);
    if(!mode||mode.normalTotalInitiative<=0)continue;
    b.engine={...b.engine,participants:b.engine.participants.map(p=>p.characterId===a.id?{...p,normalTotalInitiative:mode.normalTotalInitiative}:p)};
    a.capacity={...a.capacity,...mode};
  }
}
