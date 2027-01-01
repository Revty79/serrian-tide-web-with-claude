// Time and movement, checked against the owner's rulings in docs/rules. Every expected number was
// worked out by hand from the rule named above its test, not copied from what the code returned.
import assert from "node:assert/strict";
import {test} from "node:test";
import {getBaseInitiative} from "@/features/characters/character-rules";
import {advance,choices,seal} from "@/features/tabletop-battle/flow";
import {effective,initial} from "@/features/tabletop-battle/policy";
import {add,adjust,boundary,finish,initiative,ordinary,start,type Actor,type Battle} from "@/features/tabletop-battle/state";
import {arrivals,contest,interrupt,land} from "@/features/tabletop-battle/travel";
import {clearStep,distance} from "@/features/tabletop-map/travel";
import {initiativeAffordabilityIssue} from "@/features/tabletop-operations/initiative-affordability";
import {calculateNormalTotalInitiative,extendPendingInitiativeActionCost} from "@/features/tabletop-operations/initiative-runtime";
import {resolvePercentileCheck} from "@/features/tabletop-operations/percentile-resolution";
import {grappleCost,grappleResult,rivalClaim} from "@/features/tabletop-operations/round-continuity";
import {getReactionCommitment,reconcileReaction} from "@/features/tabletop-operations/runtime-integration";
import {measurePath,type Square} from "@/features/tabletop-operations/tactical-path";

const map="153f734c-86bc-4cde-9aea-fca77abf5a72";
const reason="At the table";

// Dexterity 25 with Movement 2 is the rulings' usual example: (1 + 5) x 2 = 12 each Round.
function person(id:number,dexterity=25,baseMovement=2,at?:Square):Actor{
  return {id,name:"Participant "+id,side:"ally",hidden:false,width:1,height:1,at,
    capacity:{sourceKind:"player-character",characterId:id,dexterity,baseMovement,movementMode:"Walk",
      normalTotalInitiative:calculateNormalTotalInitiative(dexterity,baseMovement)}};
}
const fight=(...people:Actor[])=>start(71,5,"Harbor",people,map,{map,pin:1,feet:3});
const has=(b:Battle,id:number)=>initiative(b,id).currentInitiative;
const choose=(b:Battle,id:number,source:string)=>seal(b,{actor:id,pick:{source}});
function work(b:Battle,id:number,cost:number){
  b.offers.push({actor:id,id:"work"+id,label:"Work",cost,reason});
  return choose(b,id,"work"+id);
}
const action=(b:Battle,id:number)=>b.engine.pendingActions.findLast(p=>p.actorCharacterId===id)!;
const freeze=(b:Battle,actor:number)=>adjust(b,{op:"freeze",actor,aware:true,reason});
const recover=(b:Battle,actor:number,mayStop=false)=>adjust(b,{op:"recover",actor,mayStop,reason});
const set=(b:Battle,actor:number,value:number)=>adjust(b,{op:"balance",actor,value,reason});

const board={width:40,height:40,feet:3,footprint:{width:1,height:1},obstacles:[] as Square[]};
const legs=[{key:"l",name:"Left leg",disabled:true},{key:"r",name:"Right leg",disabled:false}];
const arms=(left:boolean,right:boolean)=>[{key:"l",name:"Left arm",disabled:left},{key:"r",name:"Right arm",disabled:right}];
const east=(n:number)=>Array.from({length:n+1},(_,x)=>({x,y:0}));
const diagonal=(n:number)=>Array.from({length:n+1},(_,i)=>({x:i,y:i}));
const price=(path:Square[],movement:number,limbs:typeof legs=[])=>measurePath(board,path,movement,limbs).cost;
function walk(b:Battle,id:number,...path:Square[]){
  const a=b.actors.find(p=>p.id===id)!;
  return seal(b,{actor:id,pick:{source:"move",path},
    route:{through:0,...measurePath(board,[a.at!,...path],a.capacity.baseMovement,[])}});
}

// ---- Initiative and Rounds

test("Initiative is 1 below Dexterity 5, else 1 + Dexterity / 5 rounded down, times the chosen Movement, with no roll",()=>{
  for(const [dexterity,base] of [[1,1],[4,1],[5,2],[9,2],[10,3],[25,6],[29,6],[30,7]])assert.equal(getBaseInitiative(dexterity),base);
  assert.equal(calculateNormalTotalInitiative(30,5),35);
  assert.equal(calculateNormalTotalInitiative(4,5),5);
  for(let i=0;i<5;i++)assert.equal(has(fight(person(1)),1),12);
});

test("unspent Initiative and debt carry over in full: 12, 24, 36; spend 5 of 12 and get 19; -2 becomes 10",()=>{
  const held=fight(person(1));
  for(const next of [24,36,48]){choose(held,1,"hold");boundary(held);assert.equal(has(held,1),next);}
  const spent=fight(person(1));
  work(spent,1,5);advance(spent);assert.equal(has(spent,1),7);
  choose(spent,1,"pass");boundary(spent);assert.equal(has(spent,1),19);
  const debt=fight(person(1));
  set(debt,1,-2);boundary(debt);assert.equal(has(debt,1),10);
});

test("a Round can't end while someone still has a choice to make",()=>{
  const b=fight(person(1),person(2));
  choose(b,1,"hold");
  assert.throws(()=>boundary(b));
  choose(b,2,"pass");boundary(b);
  assert.deepEqual([has(b,1),has(b,2)],[24,24]);
});

test("someone who left earns nothing for the Rounds away and comes back with the balance they left with",()=>{
  const b=fight(person(1),person(2));
  adjust(b,{op:"leave",actor:1,reason});
  for(let i=0;i<2;i++){choose(b,2,"pass");boundary(b);}
  assert.equal(has(b,1),12);
  adjust(b,{op:"return",actor:1,reason});assert.equal(has(b,1),12);
  choose(b,2,"pass");advance(b);choose(b,1,"pass"); // the clock comes down from 36 to 12 first
  boundary(b);assert.equal(has(b,1),24);
});

test("a late arrival gets one full allocation, now or next Round, without rewinding the clock",()=>{
  const now=fight(person(1));
  work(now,1,5);advance(now);
  add(now,person(2,30,5),false);
  assert.equal(has(now,2),35);
  assert.equal(now.engine.runtime.timelineInitiative,7);
  const next=fight(person(1));
  add(next,person(2,30,5),true);
  assert.deepEqual(ordinary(next),[1]);
  choose(next,1,"pass");boundary(next);assert.equal(has(next,2),35);
});

test("automatic Rounds are their own setting: by default the clock runs on but the next Round waits for the G.O.D.",()=>{
  assert.equal(effective(initial,["round","conditions","environment"]),"manual");
  assert.notEqual(effective(initial,["flow"]),"manual");
  assert.equal(effective({preset:"automatic",overrides:{}},["round","conditions","environment"]),"automatic");
  assert.equal(effective({preset:"automatic",overrides:{round:"manual"}},["flow"]),"automatic");
});

test("nobody can choose while the G.O.D. has paused the fight, and the balance and choice are still there after",()=>{
  const b=fight(person(1));
  b.paused=true;
  assert.deepEqual(choices(b,1),[]);assert.throws(()=>choose(b,1,"pass"));
  b.paused=false;
  assert.equal(has(b,1),12);assert.deepEqual(ordinary(b),[1]);
});

// ---- Paralysis

test("paralysis freezes the balance: -2 stays -2 for two Rounds, then recovery adds half of 12 once and leaves 4",()=>{
  const b=fight(person(1),person(2));
  set(b,1,-2);freeze(b,1);
  for(let i=0;i<2;i++){choose(b,2,"pass");boundary(b);assert.equal(has(b,1),-2);}
  recover(b,1);assert.equal(has(b,1),4);
  freeze(b,1);recover(b,1);assert.equal(has(b,1),4);
});

test("paralyzed and recovered in the same Round: 12 with 4 spent goes on with 8, and nothing is added",()=>{
  const b=fight(person(1),person(2,10,3));
  work(b,1,4);advance(b);choose(b,2,"pass");advance(b);assert.equal(has(b,1),8);
  freeze(b,1);assert.equal(has(b,1),8);
  recover(b,1);assert.equal(has(b,1),8);
  freeze(b,1);recover(b,1);assert.equal(has(b,1),8);
});

test("paralyzed over the start of a Round: half on recovery, and the whole allocation again in the next Round",()=>{
  const b=fight(person(1),person(2));
  freeze(b,1);choose(b,2,"pass");boundary(b);assert.equal(has(b,1),12);
  recover(b,1);assert.equal(has(b,1),18);
  choose(b,2,"pass");advance(b);choose(b,1,"pass");
  boundary(b);assert.equal(has(b,1),30);
  freeze(b,1);recover(b,1);assert.equal(has(b,1),30);
});

test("half of an odd allocation rounds up: 5 gives 3",()=>{
  const b=fight(person(1,20,1),person(2));
  set(b,1,0);freeze(b,1);choose(b,2,"pass");boundary(b);
  recover(b,1);assert.equal(has(b,1),3);
});

test("a suspended action keeps what was spent and what is left: 8 with 3 spent still needs 5",()=>{
  const b=fight(person(1),person(2,10,3)); // 12 against 9
  work(b,1,8);advance(b);
  assert.deepEqual([action(b,1).initiativeSpent,action(b,1).remainingInitiativeCost,has(b,1)],[3,5,9]);
  freeze(b,1);choose(b,2,"pass");boundary(b);
  assert.deepEqual([action(b,1).initiativeSpent,action(b,1).remainingInitiativeCost,has(b,1)],[3,5,9]);
  recover(b,1);assert.equal(has(b,1),15); // 9 + 6
  choose(b,2,"pass");advance(b);
  assert.deepEqual([action(b,1).status,has(b,1)],["completed",10]);
});

test("someone aware may give up a suspended action on recovery when the G.O.D. allows it, with nothing refunded",()=>{
  const b=fight(person(1),person(2,10,3));
  work(b,1,8);advance(b);freeze(b,1);recover(b,1,true);
  assert.throws(()=>advance(b));
  adjust(b,{op:"disposition",actor:1,resume:false});
  assert.deepEqual([action(b,1).status,action(b,1).initiativeSpent,has(b,1)],["abandoned",3,9]);
});

test("when a fight ends with work unfinished, its owner decides whether to carry on",()=>{
  const b=fight(person(1),person(2,10,3));
  work(b,1,8);advance(b);finish(b);
  assert.throws(()=>advance(b));
  adjust(b,{op:"disposition",actor:1,resume:true});advance(b);
  assert.equal(action(b,1).status,"completed");
});

// ---- Choosing and paying

test("an action must be affordable before it starts: 13 of 12 is refused and changes nothing, exactly 12 is allowed",()=>{
  const b=fight(person(1)),before=structuredClone(b.engine);
  assert.throws(()=>work(b,1,13));
  assert.deepEqual(b.engine,before);
  assert.equal(initiativeAffordabilityIssue(12,12),null);
  const exact=fight(person(1));
  work(exact,1,12);advance(exact);
  assert.deepEqual([action(exact,1).status,has(exact,1)],["completed",0]);
});

test("a cost added after a valid start doesn't cancel the action: 12 plus 6 finishes next Round with 6 left",()=>{
  const b=fight(person(1),person(2));
  work(b,1,12);choose(b,2,"pass");advance(b);
  b.engine=extendPendingInitiativeActionCost(b.engine,action(b,1).id,6);
  boundary(b);assert.equal(has(b,1),12);
  choose(b,2,"pass");advance(b);
  assert.deepEqual([action(b,1).status,has(b,1)],["completed",6]);
});

test("Dodge costs 1; Block and Parry pay the full weapon cost, then 1 on success while the attacker pays the rest",()=>{
  assert.equal(getReactionCommitment("dodge"),1);
  assert.equal(getReactionCommitment("tackle"),3);
  assert.equal(getReactionCommitment("block",6),6);
  assert.throws(()=>getReactionCommitment("no-reaction"));
  const attack={committedInitiativeCost:6,attackerInitiativeCost:8};
  for(const reactionType of ["block","parry"] as const){
    const won=reconcileReaction({...attack,reactionType,succeeded:true});
    assert.deepEqual([won.defenderFinalCost,8+won.attackerAdditionalCost],[1,14]);
    const lost=reconcileReaction({...attack,reactionType,succeeded:false});
    assert.deepEqual([lost.defenderFinalCost,8+lost.attackerAdditionalCost],[6,8]);
  }
});

test("Hold and Pass cost nothing and keep the balance, but only a Holder stays in the Round",()=>{
  const b=fight(person(1),person(2),person(3,10,3));
  choose(b,1,"hold");choose(b,2,"pass");
  assert.deepEqual([has(b,1),has(b,2)],[12,12]);
  assert.equal(initiative(b,1).participationStatus,"holding");
  assert.deepEqual(choices(b,2),[]);
  // A Holder may step in later with an action of their own, or pass after all (fight rules of January 1, 2027).
  assert.deepEqual(choices(b,1).map(c=>c.source),["pass","move","mode","Grapple"]);
});

test("someone busy with an unfinished action has no other choice until it is done",()=>{
  const b=fight(person(1),person(2,10,3));
  work(b,1,8);advance(b);
  assert.deepEqual(ordinary(b),[2]);
  assert.deepEqual(choices(b,1),[]);
  for(const source of ["hold","pass","Grapple"])assert.throws(()=>choose(b,1,source));
});

test("choices at the same Initiative stay sealed and unpaid until everyone has chosen",()=>{
  const b=fight(person(1),person(2)),before=structuredClone(b.engine);
  assert.deepEqual(work(b,1,5),[]);
  assert.deepEqual(b.engine,before);
  assert.throws(()=>advance(b));
  assert.equal(work(b,2,3).length,2);
  assert.equal(b.engine.pendingActions.length,2);
});

test("work that finishes at an Initiative resolves before anyone there starts something new",()=>{
  const b=fight(person(1),person(2,10,3)); // 12 - 3 = 9, where the other is waiting
  work(b,1,3);advance(b);
  assert.equal(action(b,1).status,"completed");
  assert.deepEqual(ordinary(b),[1,2]);
});

test("two independent actions finishing at the same Initiative both happen",()=>{
  const b=fight(person(1),person(2));
  work(b,1,4);work(b,2,4);
  assert.equal(advance(b).length,2);
  assert.deepEqual([action(b,1).status,action(b,2).status],["completed","completed"]);
  assert.deepEqual([has(b,1),has(b,2)],[8,8]);
});

test("a direct conflict goes to the higher percentile roll; a tie favors the defender, or the G.O.D. if there is none",()=>{
  assert.equal(rivalClaim(1,2,68,57,2),1);
  assert.equal(rivalClaim(1,2,46,66,1),2);
  assert.equal(rivalClaim(1,2,50,50,2),2);
  assert.equal(rivalClaim(1,2,50,50),undefined);
});

// ---- Movement

test("a square is measured by real distance: on a 3 ft map a diagonal is 3 x the square root of 2",()=>{
  assert.equal(measurePath(board,east(1),2,[]).feet,3);
  assert.ok(Math.abs(measurePath(board,diagonal(2),2,[]).feet-6*Math.SQRT2)<1e-9);
  assert.ok(Math.abs(distance({x:0,y:0},{x:1,y:1},40,false,{x:3,y:3,unit:"ft"})-3*Math.SQRT2)<1e-9);
});

test("each step's cost rounds up on its own, never below 1, and then the steps are added",()=>{
  assert.equal(price(east(1),2),2);      // 1.5
  assert.equal(price(diagonal(1),2),3);  // 2.12
  assert.equal(price(diagonal(3),2),9);  // 3 + 3 + 3, not 6.36 rounded up to 7
  assert.equal(price(east(1),3),1);
  assert.equal(price(diagonal(1),3),2);  // 1.41
  assert.equal(price(east(4),5),4);      // 0.6 each, so 1 each
});

test("with one of two legs disabled movement costs double, before rounding",()=>{
  assert.equal(price(east(1),2,legs),3);      // 1.5 x 2, not 2 x 2
  assert.equal(price(diagonal(1),2,legs),5);  // 4.24
  assert.equal(price(east(1),3,legs),2);
  assert.equal(price(diagonal(1),3,legs),3);  // 2.83
  assert.throws(()=>price(east(1),2,legs.map(l=>({...l,disabled:true}))));
});

test("occupied squares block everyone, and a diagonal needs both corners clear, for every square a body covers",()=>{
  const blocked=(x:number,y:number,size=1)=>()=>
    measurePath({...board,footprint:{width:size,height:size},obstacles:[{x,y}]},diagonal(1),2,[]);
  for(const [x,y] of [[1,1],[1,0],[0,1]])assert.throws(blocked(x,y));
  assert.doesNotThrow(blocked(2,2));
  for(const [x,y] of [[2,2],[2,0],[0,2]])assert.throws(blocked(x,y,2)); // a 2 x 2 body
  const free=(x:number,y:number)=>(p:Square)=>p.x!==x||p.y!==y;
  assert.equal(clearStep({x:0,y:0},{x:1,y:1},40,false,free(1,0)),false);
  assert.equal(clearStep({x:0,y:0},{x:1,y:1},40,false,free(2,2)),true);
});

test("a move interrupted partway through a step pays for all of that step and none of the later ones",()=>{
  const b=fight(person(1,25,2,{x:0,y:0}),person(2,20,2,{x:9,y:9})); // 12 against 10
  walk(b,1,{x:1,y:1},{x:2,y:2}); // 3 + 3
  advance(b);assert.equal(has(b,1),10); // 2 of the first 3 spent
  interrupt(b,1,"Grappled");
  assert.equal(has(b,1),9);
  assert.deepEqual(b.actors[0].at,{x:0,y:0});
});

test("ruling 18: with 1 of a 3 point step paid, a forced stop takes 2 more",()=>{
  const b=fight(person(1,25,2,{x:0,y:0}),person(2,25,2,{x:9,y:9}));
  set(b,2,11);walk(b,1,{x:1,y:1},{x:2,y:2}); // 3 + 3
  advance(b);assert.equal(has(b,1),11);
  interrupt(b,1,"Grappled");
  assert.equal(has(b,1),9);
});

test("two people reaching one square roll percentile for it, and an exact tie is left to the G.O.D.",()=>{
  const b=fight(person(1,25,2,{x:0,y:0}),person(2,25,2,{x:2,y:0}));
  walk(b,1,{x:1,y:0});walk(b,2,{x:1,y:0});advance(b);
  const due=arrivals(b);
  assert.deepEqual(contest(due,id=>id===1?70:40).lost,[2]);
  assert.deepEqual(contest(due,()=>50),{rolls:{1:50,2:50},tied:[1,2],lost:[]});
});

test("a step into a square that is no longer clear is still paid for and ends the move at the last clear square",()=>{
  const b=fight(person(1,25,2,{x:0,y:0}));
  walk(b,1,{x:1,y:0},{x:2,y:0});advance(b);
  land(b,arrivals(b)[0].work,false);
  assert.equal(has(b,1),10);
  assert.deepEqual(b.actors[0].at,{x:0,y:0});
  assert.deepEqual(ordinary(b),[1]);
});

// ---- Grappling

test("a grapple costs 2, to start or to escape either way; with one working hand a two-handed one costs 4",()=>{
  assert.equal(grappleCost("two-handed",arms(false,false)),2);
  assert.equal(grappleCost("two-handed",arms(true,false)),4);
  assert.equal(grappleCost("one-handed",arms(true,false)),2);
  assert.throws(()=>grappleCost("two-handed",arms(true,true)));
});

test("someone held may escape by Strength or Grappling but not walk away",()=>{
  const b=fight(person(1,25,2,{x:0,y:0}),person(2));
  b.actors[0].heldBy=2;
  const sources=choices(b,1).map(c=>c.source);
  assert.ok(sources.includes("Strength")&&sources.includes("Grappling"));
  assert.ok(!sources.includes("move")&&!sources.includes("Grapple"));
});

test("an escape needs a successful roll that beats the grappler; ties stay held",()=>{
  const roll=(resultTotal:number,originalTarget:number)=>resolvePercentileCheck({resultTotal,originalTarget});
  assert.equal(grappleResult(roll(80,60),roll(70,60)),"won");   // 3 successes against 2
  assert.equal(grappleResult(roll(65,60),roll(80,60)),"held");
  assert.equal(grappleResult(roll(70,60),roll(70,60)),"held");  // same roll
  assert.equal(grappleResult(roll(70,60),roll(60,50)),"held");  // same number of successes
  assert.equal(grappleResult(roll(40,60),roll(30,60)),"held");  // both fail
  assert.equal(grappleResult(roll(60,60),roll(59,60)),"won");
});

// ---- Found and fixed in the December 31 check

test("a move stopped exactly between two steps doesn't pay for the step that never began",()=>{
  const b=fight(person(1,25,2,{x:0,y:0}));
  walk(b,1,{x:1,y:0},{x:2,y:0}); // 2 + 2
  advance(b);land(b,arrivals(b)[0].work,true);
  assert.equal(has(b,1),10);
  interrupt(b,1,"Grappled");
  assert.equal(has(b,1),10);
});

test("choices at the same Initiative work in either order when one person's balance is above the clock",()=>{
  for(const waits of [true,false]){
    const b=fight(person(1));
    add(b,person(2,30,5),false); // arrives with 35 while the clock stands at 12
    assert.deepEqual(ordinary(b),[1,2]);
    const first=()=>choose(b,1,"hold"),second=()=>work(b,2,5);
    for(const pick of waits?[first,second]:[second,first])assert.doesNotThrow(pick);
  }
});

