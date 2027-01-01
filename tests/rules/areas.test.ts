// Areas of Spells on the map, checked against ruling 40 and the owner's addition about allies and enemies.
// Every expected square was worked out by hand on squares of 3 feet.
import assert from "node:assert/strict";
import {test} from "node:test";
import {areaShape} from "@/features/spell-construction/area-shape";
import {covers,reached,squares,type Grid} from "@/features/tabletop-battle/area";
import {landing,stance} from "@/features/tabletop-battle/landing";
import {onlyAffected} from "@/features/tabletop-operations/action-effect-bridge";
import {confirmMeasuredRanges} from "@/features/tabletop-operations/construction-effect-range";
import type {Area,Battle} from "@/features/tabletop-battle/state";

const yard:Grid={width:40,height:40,wrap:false,feet:3};
const shape=(ruleId:string,quantity=0)=>areaShape({ruleId,quantity})!;
const someone=(id:number,x:number,y:number,width=1,height=1)=>({id,at:{x,y},width,height});
const ids=(people:{id:number}[]|undefined)=>people?.map(p=>p.id);

test("sizes follow the Spell rules, and what they leave open is named",()=>{
  assert.deepEqual([shape("radius").feet,shape("radius",2).feet,shape("cone",1).feet,shape("line",3).feet,shape("wall").feet],[10,30,40,60,30]);
  assert.deepEqual([shape("cone").missing,shape("sphere-cube-zone").missing,shape("wall").missing],["degrees","feet",null]);
});

test("a radius counts from the middle of its square, everyone in it included",()=>{
  // 10 feet: 3 squares straight (9 ft), 2 and 2 squares (8.5 ft), not 3 and 2 squares (10.8 ft).
  const people=[someone(1,10,10),someone(2,13,10),someone(3,12,12),someone(4,13,12),someone(5,14,10),someone(6,14,9,2,2)];
  assert.deepEqual(ids(reached(people,people[0],shape("radius"),{at:{x:10,y:10}},yard)),[1,2,3]);
  // One square of a large creature inside is enough.
  assert.deepEqual(ids(reached([someone(7,6,9,2,2)],people[0],shape("radius"),{at:{x:10,y:10}},yard)),[7]);
});

test("a line and a wall cover squares for their whole length",()=>{
  const line=shape("line"),caster=someone(1,5,5);
  // From the caster, the first 30 feet are the ten squares next to them.
  assert.deepEqual(ids(reached([caster,someone(2,6,5),someone(3,15,5),someone(4,16,5),someone(5,10,6)],caster,line,{at:{x:5,y:5},toward:{x:9,y:5}},yard)),[2,3]);
  // Started elsewhere, its own square counts, so ten squares end one earlier.
  assert.deepEqual(ids(reached([someone(2,8,5),someone(3,17,5),someone(4,18,5)],caster,shape("wall"),{at:{x:8,y:5},toward:{x:9,y:5}},yard)),[2,3]);
  assert.equal(squares(line,{at:{x:8,y:5},toward:{x:9,y:5}},yard,false).length,10);
  assert.equal(covers(line,{at:{x:5,y:5}},yard,true),undefined);
});

test("a cone needs a width and never reaches back to the caster",()=>{
  const cone=shape("cone"),caster=someone(1,20,20),spot={at:{x:20,y:20},toward:{x:25,y:20}};
  const people=[caster,someone(2,25,20),someone(3,25,24),someone(4,25,26),someone(5,19,20),someone(6,31,20)];
  assert.equal(reached(people,caster,cone,spot,yard),undefined);
  // 90 degrees: half of it, 45, on each side. 5 across and 4 down is 39 degrees, 5 and 6 is 50. 11 squares are 33 ft.
  assert.deepEqual(ids(reached(people,caster,cone,spot,yard,90)),[2,3]);
});

test("an area reaches across the seam of a world map",()=>{
  assert.deepEqual(ids(reached([someone(2,39,5),someone(3,36,5)],someone(1,20,20),shape("radius"),{at:{x:1,y:5}},{...yard,wrap:true})),[2]);
});

function fight(){
  const actor=(id:number,side:"ally"|"enemy"|"neutral",x:number)=>({id,side,name:"P"+id,hidden:false,width:1,height:1,at:{x,y:5}});
  return {actors:[actor(1,"ally",5),actor(2,"ally",7),actor(3,"enemy",8),actor(4,"neutral",6),{...actor(5,"enemy",6),absent:true}]} as unknown as Battle;
}
const zone:Area={id:"zone",label:"AoE container",range:null,area:true,self:false,capacity:null,shape:shape("sphere-cube-zone",1),spot:{at:{x:6,y:5}}};

test("nobody has to be ticked: the map finds everyone who is present",()=>{
  const b=fight(),burst:Area={...zone,id:"burst",shape:shape("radius")};
  assert.deepEqual(landing(b,1,burst,{},yard),[1,2,3,4]);
  // The G.O.D. may still decide otherwise.
  assert.deepEqual(landing(b,1,burst,[3],yard),[3]);
  // Without a map only the G.O.D. can tell.
  assert.equal(landing(b,1,burst,{}),undefined);
});

test("the G.O.D. gives a size the rules leave open, once in a fight",()=>{
  const b=fight();
  assert.equal(landing(b,1,zone,{},yard),undefined);
  assert.deepEqual(landing(b,1,zone,{size:3},yard),[1,2,4]);
  assert.deepEqual(landing(b,1,zone,{},yard),[1,2,4]);
  assert.deepEqual(b.sizes,{"zone+1":3});
});

test("Exclude Target passes over people, and Include Target reaches them anyway",()=>{
  const b=fight(),burst:Area={...zone,id:"burst",shape:shape("radius"),spot:{at:{x:6,y:5}}};
  b.actors.push({...b.actors[0],id:6,at:{x:30,y:30},side:"neutral"},{...b.actors[0],id:7,at:{x:30,y:31},absent:true});
  assert.deepEqual(landing(b,1,burst,{},yard),[1,2,3,4]);
  // Someone who has left the fight can't be added any more.
  assert.deepEqual(landing(b,1,burst,{},yard,{leaveOut:[2,4],add:[{id:6},{id:7}]}),[1,3,6]);
  // What the G.O.D. decides at the end stays as it is.
  assert.deepEqual(landing(b,1,burst,[2],yard,{leaveOut:[2]}),[2]);
});

test("someone added counts for the side the caster says, and nobody else changes sides",()=>{
  const b=fight(),as=stance(b,1,{add:[{id:4,as:"ally"},{id:3}]});
  assert.deepEqual([1,2,3,4].map(as),["ally","ally","enemy","ally"]);
  assert.equal(stance(b,1)(4),"neutral");
});

test("an area on the caster moves with the caster",()=>{
  const b=fight();
  assert.deepEqual(landing(b,2,{...zone,shape:shape("radius"),centered:true,spot:{at:{x:30,y:30}}},{},yard),[1,2,3,4]);
});

test("one Spell hurts enemies and helps allies, and leaves neutral people alone",()=>{
  const part=(affects:string|undefined,targets:number[])=>({key:affects??"all",effect:null,instruction:{affects},applicationSupported:true,requiresGodReview:false,targetParticipantIds:targets});
  const source={effects:[part("enemies",[1,2,3,4]),part("allies",[1,2,3,4]),part(undefined,[1,2,3,4])]} as unknown as Parameters<typeof onlyAffected>[0];
  const seen=(caster:number)=>onlyAffected(source,stance(fight(),caster)).effects.map(e=>[e.key,...e.targetParticipantIds]);
  assert.deepEqual(seen(1),[["enemies",3],["allies",1,2],["all",1,2,3,4]]);
  assert.deepEqual(seen(3),[["enemies",1,2],["allies",3],["all",1,2,3,4]]);
  // A neutral caster has no enemies yet and only helps themselves.
  assert.deepEqual(seen(4),[["allies",4],["all",1,2,3,4]]);
  assert.throws(()=>onlyAffected(source),/allies and who are enemies/);
});

test("a distance the map measured confirms the range, and nothing else",()=>{
  const effect=(onlyRange:boolean)=>({key:"a",effect:null,applicationSupported:true,requiresGodReview:true,targetParticipantIds:[3],
    instruction:{targetGroupId:"g",targetGroupKind:"target",spellRange:{ruleId:"short",requiresRuling:true,reason:"?",evidence:null,...onlyRange?{onlyRange}:{}}}});
  const [plain,manual]=confirmMeasuredRanges([effect(true),effect(false)] as never,{"g:3":12});
  assert.deepEqual([plain.requiresGodReview,manual.requiresGodReview],[false,true]);
  assert.deepEqual(plain.instruction.spellRange,{ruleId:"short",requiresRuling:false,reason:"",evidence:{distanceFeet:12}});
  assert.equal(confirmMeasuredRanges([effect(true)] as never,{"g:4":12})[0].requiresGodReview,true);
});
