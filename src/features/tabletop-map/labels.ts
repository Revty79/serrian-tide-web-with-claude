import type {Point} from "./model";
import {middle,span,type TableToken} from "./sprite-token";

type Box=Point&{w:number;h:number};
const overlap=(a:Box,b:Box)=>Math.max(0,a.w+b.w-Math.abs(a.x-b.x))*Math.max(0,a.h+b.h-Math.abs(a.y-b.y));

// Reserve every visible face first. Keep names attached to their own
// square, even at very low zoom where a completely clear slot may not fit.
export function namePositions(tokens:(Point&{name:string}&Pick<TableToken,"footprint"|"art">)[],cell:number){
  const faces=tokens.map(t=>{
    // A figure is taller than its square. Its head must stay free too.
    const radius=Math.min(54,cell*.475)*span(t),up=t.art?cell*.75*span(t):radius,{x,y}=middle(t);
    return {x:x*cell,y:y*cell+(radius-up)/2,w:radius,h:(radius+up)/2,radius,up};
  });
  const labels:Box[]=[];
  return tokens.map((t,i)=>{
    const w=Math.min(48,8+4*t.name.length),h=11;
    const {radius,up}=faces[i],{x,y}=middle(t);
    const side=radius+w+1,under=radius+h+1,over=-up-h-1;
    let best=Infinity,dx=0,dy=under;
    for(const [left,top] of [[0,under],[0,over],[side,0],[-side,0],[side,under],[-side,under],[side,over],[-side,over]]){
      const box={x:x*cell+left,y:y*cell+top,w,h};
      let score=0;
      for(const p of faces)score+=overlap(box,p)*2;
      for(const p of labels)score+=overlap(box,p);
      if(score<best){best=score;dx=left;dy=top;}
      if(!score)break;
    }
    labels.push({x:x*cell+dx,y:y*cell+dy,w,h});
    return {left:dx,top:dy};
  });
}
