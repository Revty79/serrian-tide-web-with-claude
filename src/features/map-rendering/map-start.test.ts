import {strict as assert} from "node:assert";
import {test} from "node:test";
import {emptyMap} from "./map-document";
import {MAP_FAMILIES,MAP_FAMILY_BOUNDS} from "./map-family";
import {recommendedSize,startingSizes} from "./map-start";

test("every family starts sparse",()=>{
 for(const family of MAP_FAMILIES){
  const sizes=startingSizes(family);
  assert.ok(sizes.length);
  for(const [w,h] of sizes){
   const draft=emptyMap(crypto.randomUUID(),family,w,h);
   assert.deepEqual(draft.chunks,{});
  }
  const bounds=MAP_FAMILY_BOUNDS[family];
  const custom=emptyMap(crypto.randomUUID(),family,bounds.width,bounds.height);
  assert.equal(custom.width,bounds.width);
 }
 assert.deepEqual(recommendedSize("world"),[512,256]);
 assert.deepEqual(recommendedSize("tactical"),[40,30]);
 assert.deepEqual(recommendedSize("underground"),[128,96]);
});
