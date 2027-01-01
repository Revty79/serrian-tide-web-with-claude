import assert from "node:assert/strict";
import test from "node:test";
import {namePositions} from "./labels";
import {middle,span} from "./sprite-token";

test("a party standing on three sides of the guard leaves the center of every token clear",()=>{
  const tokens=[{x:4,y:3,name:"Rowan"},{x:5,y:3,name:"Second Voyager"},{x:4,y:4,name:"Wayfarer 3"},
    {x:3,y:3,name:"Wayfarer 4"},{x:4,y:2,name:"Veiled lookout"}];
  const cell=42;
  for(const party of [tokens,[...tokens].reverse()]){
    const positions=namePositions(party,cell);
    for(const [i,{left,top}] of positions.entries()){
      const t=party[i];
      for(const p of party)assert.ok(Math.abs((t.x-p.x)*cell+left)>=Math.min(48,8+4*t.name.length)
        ||Math.abs((t.y-p.y)*cell+top)>=11,t.name+" covered "+p.name);
    }
  }
});

test("a Creature that stands on several squares is drawn over all of them, with its name outside",()=>{
  const dragon={x:4,y:3,name:"Dragon",footprint:{width:3,height:2}},cell=42;
  assert.deepEqual([middle(dragon),span(dragon)],[{x:5,y:3.5},3]);
  assert.deepEqual([middle({x:4,y:3}),span({})],[{x:4,y:3},1]);
  const [{left,top}]=namePositions([dragon],cell);
  assert.ok(Math.abs(left)>=cell*1.4||Math.abs(top)>=cell*1.4,`${left}, ${top}`);
});

test("a name never covers the head of a figure, which is taller than its square",()=>{
  const cell=35,art={} as NonNullable<Parameters<typeof namePositions>[0][number]["art"]>;
  const party=[{x:4,y:3,name:"Alden Emberlane",art},{x:5,y:3,name:"Sable Brightwater",art}];
  for(const [i,{left,top}] of namePositions(party,cell).entries())for(const p of party){
    const across=Math.abs((party[i].x-p.x)*cell+left),down=(party[i].y-p.y)*cell+top;
    assert.ok(across>=48||down>=11||down<=-cell*.73-11,party[i].name+" covered "+p.name);
  }
});
