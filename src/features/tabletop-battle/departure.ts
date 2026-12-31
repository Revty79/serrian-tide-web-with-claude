import "server-only";
import {ensure,type Tx,type Context} from "@/features/tabletop-session/authority";
import {suspendCombatantInTransaction} from "@/features/tabletop-operations/combat-participation-service";
import {loadInitiativeEngineInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {runtime} from "./clock";
import {endWork} from "./contact";
import {reveal} from "./declare";
import {actor,adjust,aimedAt,initiative,ordinary,type Battle,type Entry} from "./state";
import type {Order} from "./model";

// Anyone can be taken out of the fight at any point, even while others are
// choosing or they cannot act themselves. Their unfinished work ends and is not
// refunded. What was already on its way to them waits for a G.O.D. ruling.
export async function depart(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"leave"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(!c.player&&!b.ended&&!a.absent&&!a.waiting,"Choose someone who is still in the fight.");
  ensure(!b.conflict&&!b.rulings?.length,"Finish the open ruling first.");
  const open=b.work.filter(w=>w.actor===a.id&&!w.settled&&
    b.engine.pendingActions.some(p=>p.id===w.id&&["active","interrupted"].includes(p.status)));
  ensure(!open.some(w=>w.portion),"Resolve the shots they have already fired first.");
  const before=initiative(b,a.id).currentInitiative;
  // A sealed choice has spent nothing. The one they made goes with them, and
  // whoever had picked them as a target chooses again.
  const again=b.sealed.filter(s=>s.actor!==a.id&&aimedAt(s).includes(a.id));
  const given=b.sealed.find(s=>s.actor===a.id);
  b.sealed=b.sealed.filter(s=>s!==given&&!again.includes(s));
  for(const w of open)if(w.declaration)await endWork(tx,c,b,w,false,o.reason);
  const context=await runtime(tx,c,b.encounter);
  await suspendCombatantInTransaction(tx,context,{authority:"god-owner",userId:context.ownerUserId},a.id,o.reason,true);
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  const entry=adjust(b,o);
  for(const w of open)w.settled=true;
  entry.evidence={command:o,before,after:initiative(b,a.id).currentInitiative,choice:given};
  const entries=[entry,...again.map(s=>({summary:actor(b,s.actor).name+" chooses again. Their target left.",
    actors:[s.actor],evidence:{choice:s},personal:true}))];
  // The others stay sealed until everyone still here has chosen.
  if(b.responding){
    b.responding.remaining=b.responding.remaining.filter(id=>id!==a.id);
    if(b.responding.remaining.some(id=>!b.sealed.some(s=>s.actor===id)))return entries;
  }else if(!b.sealed.length||ordinary(b).length)return entries;
  if(b.sealed.length)return [...entries,...await reveal(tx,c,b)];
  const events=b.responding?.events??[];
  delete b.responding;
  return [...entries,...events];
}
