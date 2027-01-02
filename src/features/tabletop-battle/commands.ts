import "server-only";
import {roundWeather} from "@/features/tabletop-environment/weather";
import {randomUUID} from "node:crypto";
import {sql} from "drizzle-orm";
import {ensure,notify,one,roster,type Tx,type Context} from "@/features/tabletop-session/authority";
import {grant,conclude} from "./rewards";
import {guardPlay,guardRuling,onHold,pauses} from "@/features/tabletop-multiplayer/holds";
import {interactions} from "@/features/tabletop-interaction/records";
import {lastFightRoll,shareFightRolls} from "@/features/tabletop-multiplayer/privacy";
import {prepareTabletopLifecycleMutationInTransaction} from "@/features/lifecycle/tabletop-lifecycle-service";
import {readBorrowedLivesInTransaction} from "@/features/tabletop-operations/combat-spell-recovery-service";
import {restoreCreatureAbilityUseInTransaction} from "@/features/tabletop-operations/creature-ability-uses-service";
import * as clock from "@/features/tabletop-operations/initiative-runtime";
import type {Command,Order} from "./model";
import {actor,adjust,boundary,finish,rawMagic,release,renew,unresolved,type Battle,type Entry} from "./state";
import {initiate,reinforce,placement,site} from "./admission";
import {gripTarget,settleContests,ruleGrip} from "./grapple";
import {settleContact,endWork} from "./contact";
import {comeBack,depart,giveUp} from "./departure";
import {giveLife} from "./casting";
import {interrupt} from "./travel";
import {endSpell,held,resolve,setDelay} from "./resolve";
import {handleRequest} from "./inventory";
import {allow,ask,settleDeeds} from "./deeds";
import {distanceRequest} from "./range";
import {balances} from "./timeline";
import {correct} from "./corrections";
import {approved,configure} from "./automation";
import {answer,nobodyElse,permit,windows} from "./response";
import {affect,unaffect} from "./lasting";
import {cure,poison} from "./poison";
import {injure,mend} from "./wounds";
import {mendGear,strain} from "./wear";
import {ruleCondition,ruleWake,reviewHealth,wake} from "./conditions";
import {ruleSource} from "./source-ruling";
import {choose} from "./declare";
import {ruleRoll} from "./dice";
import {settlePaths} from "./path-service";
import {newPools} from "./modes";
import {advance} from "./flow";
import {withBattleRules} from "./authority";
import {loadInitiativeEngineInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {persistClock} from "./clock";
import {current,elsewhere,persist,recordEvents,saveGrants,shelve} from "./records";

// Orders that bring someone into the fight, move the clock or land a blow.
const hurts=new Set<Order["op"]>(["start","poison","injure","join","return","step","award","round","resolve","incoming","ruleHit","ruleEffect","revive","backlash","unaffect","giveLife"]);

// What the G.O.D. can put right while play is on hold. The clock stands still meanwhile.
export const corrections=new Set<Order["op"]>(["pause","correct","condition","wake","balance","freeze","recover","hands","load","grappling",
  "release","stop","cure","mend","strain","durability","giveBack","affect","unaffect","side","reveal","roll"]);
const personal=new Set<Order["op"]>(["choose","respond","disposition","giveUp","giveLife","askCost","range","delay","ask"]);

/** Everyone shares one clock, so a paused Scene, a paused fighter or an undecided trap holds the fight.
 * The others can still make their own choices while one of them is paused. */
export async function guardFight(tx:Tx,c:Context,b?:Battle,o?:Order){
  ensure(c.session&&c.scene);
  const {scenes,characters,aside}=await pauses(tx,c.session);
  ensure(!aside.includes(c.scene),c.player?onHold:"The fight in this Scene is set aside. Come back to it first.");
  const fighting=b?b.actors.filter(a=>!a.absent):await roster(tx,c,c.scene);
  const waiting=fighting.filter(a=>characters.includes(a.id));
  const own=o&&personal.has(o.op)&&"actor" in o&&!waiting.some(a=>a.id===o.actor);
  ensure(!scenes.includes(c.scene)&&(!waiting.length||own),onHold);
  ensure(!(await interactions(tx,c)).data.events?.length,c.player?onHold:"Decide what was set off on the map first.");
}

async function close(tx:Tx,c:Context,b:Battle){
  ensure(!c.player&&c.session&&b.ended&&!b.reconciled);
  ensure(!b.actors.some(a=>a.disposition!==undefined||a.frozen?.action),"Wait for each outstanding action decision.");
  ensure(!b.engine.pendingActions.some(p=>p.status==="active"),"Resolve the actions that continued after combat.");
  const [spell]=held(b);
  ensure(!spell,spell?.label+" still waits to go off. Let it go off, or end it, first.");
  const open=b.strains?.[0];
  ensure(!open,open&&"Say first how much Durability "+actor(b,open.actor).name+"'s "+open.name+" loses.");
  const borrowed=await readBorrowedLivesInTransaction(tx,b.encounter);
  ensure(!borrowed.length,borrowed.map(id=>actor(b,id).name).join(", ")+": alive only while a Spell lasts. End it under Manage participant, with Take off a bonus, penalty or condition.");
  await prepareTabletopLifecycleMutationInTransaction(tx,{entityKind:"encounter",entityId:b.encounter},
    {userId:c.user,roles:["god"]});
  b.engine=clock.closeInitiativeRuntime(b.engine);
  b.reconciled=true;
}

async function act(tx:Tx,c:Context,b:Battle,o:Exclude<Order,{op:"start"|"assist"|"setAside"|"takeUp"}>):Promise<Entry[]>{
  if(o.op==="policy"||o.op==="standing"||o.op==="assign"||o.op==="take")return configure(b,c,o);
  if(c.player){
    ensure((o.op==="choose"||o.op==="range"||o.op==="askCost"||o.op==="ask"||o.op==="disposition"||o.op==="giveUp"||o.op==="giveLife"||o.op==="respond"||o.op==="delay")&&o.actor===c.player);
    ensure(b.actors.some(a=>a.id===c.player&&a.player===c.user));
    ensure(!(o.op==="giveUp"||o.op==="disposition"&&!o.resume)||!rawMagic(b,o.actor),"Raw magic is taking your life. Your G.O.D. says whether it can still be stopped.");
  }else if(o.op==="choose"||o.op==="disposition"||o.op==="giveUp"||o.op==="giveLife"||o.op==="delay"){
    ensure(!actor(b,o.actor).player||o.op==="delay"&&b.ended||(o.op==="giveUp"||o.op==="disposition")&&rawMagic(b,o.actor),"That decision belongs to the Player.");
  }
  if(o.op==="pause"){
    ensure(o.paused!==b.paused);
    b.paused=o.paused;
    return [{summary:o.paused?"Combat paused":"Combat resumed",actors:[]}];
  }
  ensure(!b.paused||corrections.has(o.op),"The G.O.D. paused combat. Pending decisions are saved.");
  if(o.op==="leave"||o.op==="yield")return depart(tx,c,b,o);
  if(o.op==="side"){
    const a=actor(b,o.actor);
    a.side=o.side;
    return [{summary:a.name+(o.side==="ally"?" now stands with the allies.":o.side==="enemy"?" is now an enemy.":" now stands on neither side."),
      actors:[a.id],evidence:o,private:a.hidden}];
  }
  // Whoever dodges may need it to move out of the way.
  if(o.op==="load"){
    const a=actor(b,o.actor);
    if(o.movement===null)delete a.load;
    else a.load={movement:o.movement,reason:o.reason};
    return [{summary:o.movement===null?a.name+"'s load counts again as recorded.":a.name+" moves at "+o.movement+"% with what they carry.",
      actors:[o.actor],evidence:o,private:a.hidden}];
  }
  // Cover, a shove or a Spell's own effect counts before the others answer or the results are in.
  if(o.op==="affect")return affect(tx,c,b,o);
  if(o.op==="unaffect")return unaffect(tx,c,b,o);
  if(o.op==="roll")return ruleRoll(tx,c,b,o);
  if(o.op==="endSpell")return endSpell(b,o);
  if(o.op==="strain")return strain(tx,c,b,o);
  const pending=await windows(tx,b,c);
  if(o.op==="permit")return permit(tx,c,b,pending,o);
  if(o.op==="awareness"||o.op==="respond")return answer(tx,c,b,pending,o);
  if(o.op==="nobodyElse")return nobodyElse(tx,c,b,pending);
  // The G.O.D. can stop raw magic while its caster is being attacked, so they can still defend.
  ensure(!pending.length||o.op==="giveUp"&&!c.player&&rawMagic(b,o.actor)&&pending.some(w=>w.responder===o.actor),"Resolve the pending responses before continuing.");
  if(pending.length&&o.op==="giveUp")return giveUp(tx,c,b,o);
  if(o.op==="askCost"||o.op==="ruleCost")return handleRequest(tx,c,b,o);
  if(o.op==="ask")return ask(tx,c,b,o);
  if(o.op==="allow")return allow(c,b,o);
  if(o.op==="range"||o.op==="distance")return distanceRequest(tx,c,b,o);
  // Someone has answered already, and the others at this point still choose. What keeps them from choosing is settled first.
  ensure(!b.responding||o.op==="choose"||o.op==="reset"||!!b.conflict||!!b.rulings?.length||!!unresolved(b).length,"Complete the other simultaneous decisions first.");
  if(o.op==="resolve"||o.op==="incoming"||o.op==="ruleHit"||o.op==="ruleEffect"||o.op==="revive"||o.op==="backlash"||o.op==="ruleDefense"||o.op==="ruleAway"){
    ensure(!b.conflict&&!b.rulings?.length,"Finish the outstanding ruling first.");
    return resolve(tx,c,b,o);
  }
  if(o.op==="grip")return ruleGrip(b,o.work,o.success,o.reason);
  ensure(!b.rulings?.length,"Resolve the open ruling before continuing.");
  ensure(!unresolved(b).length||o.op==="award","Resolve the completed actions first.");
  ensure(!b.conflict||o.op==="award","Resolve the tied claim first.");
  if(o.op==="reset"){
    ensure(b.sealed.length);
    b.sealed=[];
    return [{summary:"G.O.D. reopened the simultaneous choices. Nothing was spent.",actors:[],evidence:o}];
  }
  ensure(!b.sealed.length||o.op==="choose","Waiting for the rest of the simultaneous choices.");
  ensure(!b.ended||["grant","recover","disposition","giveUp","step","reconcile","award","stop","release","delay","durability"].includes(o.op),"Combat has ended.");
  switch(o.op){
    case "correct":return correct(tx,c,b,o);
    case "condition":return ruleCondition(tx,c,b,o);
    case "wake":return ruleWake(tx,c,b,o);
    case "giveUp":return giveUp(tx,c,b,o);
    case "giveLife":return giveLife(tx,b,o);
    case "delay":return setDelay(b,o,!c.player);
    case "poison":return poison(tx,c,b,o);
    case "cure":return cure(tx,c,b,o);
    case "injure":return injure(tx,c,b,o);
    case "mend":return mend(tx,c,b,o);
    case "durability":return mendGear(tx,c,b,o);
    case "giveBack":{
      const ability=await restoreCreatureAbilityUseInTransaction(tx,b.encounter,o.actor,o.use,c.user,o.reason);
      return [{summary:actor(b,o.actor).name+" can use "+ability+" once more.",actors:[o.actor],private:true,evidence:o}];
    }
    case "sourceRule":return ruleSource(tx,c,b,o);
    case "choose":return choose(tx,c,b,{actor:o.actor,pick:o.pick});
    case "step":return [...advance(b),...await settlePaths(tx,c,b),...await settleContests(tx,c,b),...await settleDeeds(tx,c,b)];
    case "grappling":{
      const a=actor(b,o.actor);
      ensure(await gripTarget(tx,b,{...a,grappling:undefined},"Grappling")===undefined,"A saved Grappling check is available.");
      a.grappling={value:o.value,reason:o.reason};
      return [{summary:"Grappling target recorded for "+a.name,actors:[o.actor],evidence:o,private:true}];
    }
    case "hands":{
      const a=actor(b,o.actor);
      a.hands=o.hands;
      return [{summary:"The G.O.D. reviewed grappling anatomy for "+a.name,actors:[o.actor],evidence:o}];
    }
    case "release":{
      const a=actor(b,o.actor);
      ensure(a.heldBy);
      delete a.heldBy;
      return [{summary:a.name+" was released.",actors:[o.actor],evidence:o}];
    }
    case "stop":return [interrupt(b,o.actor,o.reason)];
    case "award":return [...await settlePaths(tx,c,b,o),...await settleContests(tx,c,b)];
    case "round":
      await newPools(tx,c,b);
      boundary(b);
      return [{summary:"Began Round "+b.engine.runtime.roundNumber,actors:[],evidence:b.engine.participants},...renew(b),...release(b),...await roundWeather(tx,c,b)];
    case "join":{
      const {people,...given}=o;
      return (await reinforce(tx,c,b,o)).map((a,i)=>({summary:a.name+(o.nextRound?" will join next Round.":" arrived."),actors:[a.id],evidence:{...given,person:people[i]}}));
    }
    case "offer":{
      const a=actor(b,o.actor);
      b.offers.push({id:randomUUID(),label:o.label,cost:o.cost,actor:a.id,reason:o.reason});
      return [{summary:a.name+" may choose "+o.label,actors:[a.id],evidence:o,private:true}];
    }
    case "return":placement(await site(tx,c,b.field),b.actors,actor(b,o.actor));return comeBack(tx,c,b,o);
    case "disposition":{
      const entry=adjust(b,o);
      if(!o.resume){
        const work=b.work.find(w=>w.actor===o.actor&&w.declaration&&!w.settled&&b.engine.pendingActions.some(p=>p.id===w.id&&p.status==="abandoned"));
        if(work)await endWork(tx,c,b,work,true,"Actor chose to abandon the outstanding action.");
      }
      return [entry];
    }
    case "freeze":case "recover":case "balance":case "reveal":return [adjust(b,o)];
    case "grant":return grant(tx,c,b,o);
    case "finish":
      finish(b);
      return [{summary:"Combat ended. Review the shared period.",actors:[],evidence:o}];
    case "reconcile":
      await close(tx,c,b);
      return [{summary:"Exploration resumed.",actors:[],evidence:o}];
  }
}

/** The G.O.D. sets a fight aside to play another Scene first, or comes back to it. It stops and goes on at the same
 * moment: no Initiative, no unfinished action, no wound and no poison moves meanwhile. */
async function shelf(tx:Tx,c:Context,command:Command,aside:boolean){
  await guardRuling(tx,c);
  const saved=await current(tx,c,true,true);
  ensure(saved&&!saved.data.reconciled&&saved.data.scene===c.scene&&saved.aside!==aside&&saved.data.token===command.token,"The encounter changed. Review the table before acting.");
  const going=(await elsewhere(tx,c)).find(f=>!f.aside);
  ensure(aside||!going,going&&"Another fight goes on in "+going.where+". Finish it, or set it aside first.");
  const b=saved.data;
  b.token=randomUUID();
  await shelve(tx,c,saved.revision,b,aside);
  await recordEvents(tx,c,saved.revision,b,[{summary:aside?"Set aside. Nothing in this fight moves on.":"Taken up again, exactly where it stopped.",actors:[],private:true}]);
  await notify(tx,c);
  return {message:aside?"The fight is set aside. Open another Scene to play it, and come back here when you want to go on.":"The fight goes on from exactly where it stopped."};
}

export async function runBattle(tx:Tx,c:Context,command:Command){
  ensure(c.session&&c.scene&&c.sceneStatus==="active"&&c.status==="active","Choose an active Scene.");
  const {op}=command.order;
  if(op==="setAside"||op==="takeUp")return shelf(tx,c,command,op==="setAside");
  const correction=!c.player&&corrections.has(command.order.op);
  if(correction)await guardRuling(tx,c);
  else await guardPlay(tx,c.session,{session:c.session,revision:c.playRevision??0});
  const saved=await current(tx,c,true);
  if(!correction)await guardFight(tx,c,saved?.data.reconciled?undefined:saved?.data,command.order);
  let o=command.order as Exclude<Order,{op:"setAside"|"takeUp"}>;
  ensure(saved?.data.token===command.token,"The encounter changed. Review the table before acting.");
  let before=saved&&o.op!=="start"?structuredClone(saved.data.engine):undefined;
  const previous=before;
  let b:Battle,events:Entry[];
  const rolled=saved&&o.op!=="start"?await lastFightRoll(tx,saved.data.encounter):0;
  // Whoever moves while dodging can end up in a trap.
  const dodges=!!saved?.data.responding?.dodgers?.length||o.op==="respond"&&!!o.path;
  // What costs nothing happens as soon as it is chosen, and another Form can come with less Health.
  const picked=o.op==="choose"?o.pick.source:undefined,deed=saved?.data.offers.some(f=>f.deed&&f.id===picked);
  const asleep=o.op==="start"?[]:saved?.data.actors.filter(a=>a.unable==="incapacitated"||o.op==="revive"&&a.unable).map(a=>a.id)??[];
  if(o.op==="start"){
    ensure(!c.player&&(!saved||saved.data.reconciled));
    b=await initiate(tx,c,o);
    events=[{summary:"Initiative calculated.",actors:[],evidence:{order:o,people:b.actors}}];
  }else{
    ensure(saved&&!saved.data.reconciled&&saved.data.scene===c.scene);
    b=saved.data;
    await one(tx,sql`select 1 from campaign_session_encounter where id=${b.encounter} and session_id=${c.session}
      and scene_id=${c.scene} and campaign_id=${c.campaign} and encounter_type='combat' and status='active' and frozen_at is null for update`);
    const present=await roster(tx,c,c.scene);
    if(o.op==="assist"||o.op==="choose"||o.op==="respond"||o.op==="step"||o.op==="round"||o.op==="return"){
      ensure(b.actors.every(a=>!a.player||a.absent||present.some(m=>m.id===a.id&&m.owner===a.player&&!m.npc)),
        "The roster changed. Ask the G.O.D. to review control.");
    }
    const request=o;
    const result=await withBattleRules(tx,c,b,async()=>{
      const applied=request.op==="assist"?await approved(tx,c,b,saved.revision,request):{order:request,context:c};
      const entries=await act(tx,applied.context,b,applied.order);
      if(applied.order.op==="step"||applied.order.op==="award")entries.push(...await settleContact(tx,c,b,before!));
      if("record" in applied)entries.push(applied.record);
      return {entries,order:applied.order};
    });
    events=result.entries;
    o=result.order;
    if(o.op==="correct"||o.op==="poison"||o.op==="injure"||o.op==="mend"||o.op==="affect"||o.op==="unaffect"||o.op==="condition"||o.op==="wake"||o.op==="step"||o.op==="award"||o.op==="disposition"||o.op==="giveUp"||o.op==="leave"||o.op==="yield"||o.op==="return"||o.op==="choose"||o.op==="respond"||o.op==="resolve"||o.op==="incoming"||o.op==="ruleHit"||o.op==="ruleEffect"||o.op==="revive"||o.op==="backlash"||o.op==="ruleDefense"||o.op==="ruleAway")before=await loadInitiativeEngineInTransaction(tx,b.encounter);
    // Other tied clients can commit against the same opportunity. Every
    // other state change invalidates outstanding forms in all windows.
    if(o.op!=="askCost"&&o.op!=="ruleCost"&&o.op!=="ask"&&o.op!=="allow"&&o.op!=="range"&&o.op!=="distance"&&(o.op!=="choose"||!b.sealed.length))b.token=randomUUID();
  }
  await persist(tx,c,saved?.revision??0,b);
  await withBattleRules(tx,c,b,async()=>{
    await persistClock(tx,c,b,before);
    if(hurts.has(o.op)||deed||o.op==="correct"&&o.correction.kind==="remove"||dodges&&!b.responding)events.push(...await reviewHealth(tx,c,b));
    const granted=b.grants.length;
    events.push(...await wake(tx,c,b,asleep,o.op==="revive"?o.people:[]));
    if(b.grants.length>granted)await saveGrants(tx,c,b);
  });
  await shareFightRolls(tx,{campaign:c.campaign,session:c.session},b.encounter,rolled,b.actors);
  balances(b,previous,events);
  await recordEvents(tx,c,saved?.revision??0,b,events);
  if(b.reconciled)await conclude(tx,c,b);
  // Private evidence stays private. A changed token still needs to
  // invalidate every participant's stale controls.
  if(events.length||b.token!==command.token)await notify(tx,c,[],b.token===command.token&&o.op!=="distance"&&o.op!=="ruleCost"&&o.op!=="allow"&&events.every(e=>e.private));
  if(["policy","take","assign","standing"].includes(o.op))return {message:"Orders updated."};
  return {message:b.sealed.length?"Choice locked. Waiting for the others.":"Encounter updated."};
}
