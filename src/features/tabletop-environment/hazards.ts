import "server-only";
import {randomUUID} from "node:crypto";
import {ensure,roster,type Tx,type Context,type Member} from "@/features/tabletop-session/authority";
import {guardPlay} from "@/features/tabletop-multiplayer/state";
import {current,persist,recordEvents} from "@/features/tabletop-battle/records";
import {withBattleRules} from "@/features/tabletop-battle/authority";
import {reviewHealth} from "@/features/tabletop-battle/conditions";
import type {Entry} from "@/features/tabletop-battle/state";
import {interactions,logEvent,save} from "@/features/tabletop-interaction/records";
import {includes,type Scene} from "@/features/tabletop-interaction/model";
import {catalog} from "@/features/tabletop-interaction/inventory";
import {selected} from "@/features/tabletop-map/binding";
import { loadPin, room } from "@/features/tabletop-map/records";
import {fire} from "./danger";
import {contact,known,occupants,standing,grant,reset,type Standing} from "./hazard-policy";
import {handle,apply} from "./handling";
import type {Order,Hazard} from "./hazard-model";

// Outside a fight, an NPC stands where the G.O.D. placed them. Without a map, everyone in the Scene is close.
function bystanders(cast:Member[],scene:Scene,mapped:boolean):Standing[]{
  const found=new Map<number,Standing>();
  if(!mapped)for(const m of cast)if(m.npc)found.set(m.id,{id:m.id,owner:"",width:1,height:1});
  for(const t of scene.targets){
    const id=t.person?.npc??t.saved;
    if(id&&!!t.where===mapped)found.set(id,{id,owner:"",map:t.where?.map,at:t.where,width:t.width,height:t.height});
  }
  return [...found.values()];
}

export async function manageHazards(tx:Tx,c:Context,o:Order){
  ensure(c.session&&c.scene);
  const prep=c.sceneStatus==="planned"&&c.status!=="completed";
  ensure(prep?!c.player:c.status==="active"&&c.sceneStatus==="active");
  if(!prep)await guardPlay(tx,c.session,{session:c.session,revision:c.playRevision??0});
  const stored=await interactions(tx,c);
  const data=stored.data,list=data.hazards??=[];
  const roomState=await room(tx,c);
  const cast=await roster(tx,c,c.scene);
  const party=cast.filter(m=>!m.npc);
  const saved=!prep?await current(tx,c,true):undefined;
  const battle=saved&&!saved.data.reconciled?saved.data:undefined;
  if(battle)ensure(!c.player&&battle.scene===c.scene&&!battle.paused&&!battle.ended&&!battle.sealed.length&&!battle.responding&&!battle.conflict&&!battle.rulings?.length,
    "Finish current decisions and resume combat before changing the environment.");
  let message="Hazard updated.";
  const fallen:Entry[]=[];
  if(o.op==="add"){
    ensure(!c.player&&list.length<64,"Check the number of hazards in this Scene.");
    ensure(o.location===undefined||o.damage,"Enter the final damage for this hit location.");
    ensure(!o.once||!o.limit,"A single-use source stops at the first trigger.");
    if(o.tool)ensure((await catalog(tx,c)).some(i=>i.id===o.tool));
    ensure(!o.blocked||o.field&&!o.hidden&&o.trigger!=="entry","A blocking area must be visible and cannot also trigger on entry.");
    if(o.field){
      const f=o.field;
      const {area}=await selected(tx,c,f,data);
      ensure(area.inside(f.from)&&area.inside(f.to)&&f.from.x<=f.to.x&&f.from.y<=f.to.y,"Use top left and bottom right within this map.");
      ensure((1+f.to.x-f.from.x)*(1+f.to.y-f.from.y)<=4096,"Select an area of up to 4,096 cells.");
    }else ensure(o.trigger!=="entry","Place an entrance trigger on a map.");
    if(!prep)ensure(!!o.field===!!roomState);
    const h:Hazard={...o,id:randomUUID(),by:c.user,version:1,state:"Armed",attempts:[],readers:[],bypassed:[],hits:0};
    list.push(h);
    if(!prep)await logEvent(tx,c,"Placed "+h.kind,h.name+" · "+h.reason);
    message=prep?"Hazard prepared for this Scene.":"Hazard placed.";
  }else{
    const h=list.find(h=>h.id===o.id&&h.version===o.version);
    ensure(h);
    if(o.op==="attempt"){
      const m=party.find(m=>m.id===c.player&&m.owner===c.user);
      ensure(m&&known(h,m)&&!prep);
      const p=roomState?.data.locations[m.id];
      const field=p?await selected(tx,c,{map:p.map,pin:o.pin},data):undefined;
      ensure(roomState?p&&p.owner===c.user&&p.step===o.step:!o.step&&!o.pin);
      ensure(contact(h,p,field?.area,p&&field?.vision(p,m)));
      const result=await handle(tx,c,h,m,o.verb);
      message=result==="Review"?"Waiting for a ruling.":result==="Allowed"?"Action recorded.":"Attempt unsuccessful.";
    }else{
      const d=o.decision;
      ensure(!c.player&&(!prep||d==="Retire"));
      if(h.field&&d!=="Retire"){
        const pin=await loadPin(tx,c.campaign,h.field.map);ensure(pin?.data.active);
        await selected(tx,c,{map:h.field.map,pin:pin.revision},data);
      }
      const m=party.find(m=>m.id===o.character);
      ensure(!o.character||m||d==="Trigger"&&cast.some(p=>p.id===o.character),"Choose a Character in this Scene.");
      ensure(h.state!=="Destroyed"||d==="Retire");
      if(d==="Retire")data.hazards=list.filter(l=>l!==h);
      else if(d==="Destroy")h.state="Destroyed";
      else if(d==="Disarm"){h.state="Disarmed";h.attempts=[];}
      else if(d==="Reset")reset(h);
      else if(d==="Trigger"||d==="Tick"){
        ensure(!battle||d!=="Tick","During combat, advance environmental time through Initiative.");
        const fighters=battle?.actors.filter(a=>!a.waiting&&!a.absent)
          .map(a=>({id:a.id,owner:a.player??"",map:battle.field?.map,at:a.at,width:a.width,height:a.height}));
        const characters=party.flatMap(p=>standing(p,roomState?.data));
        if(fighters)ensure(occupants(h,characters).every(p=>includes(fighters,p)),"A Character in this area is outside the fight. Bring them in first.");
        const targets=occupants(h,fighters??[...characters,...bystanders(cast,data,!!roomState)]).filter(x=>!o.character||x.id===o.character);
        const execute=()=>fire(tx,c,h,targets,d+" · "+o.reason,battle?.encounter);
        const hit=battle?await withBattleRules(tx,c,battle,async()=>{
          const done=await execute();
          if(done)fallen.push(...await reviewHealth(tx,c,battle));
          return done;
        }):await execute();
        ensure(hit,"Nobody is in the area, or everyone there has already bypassed it.");
      }else if(d==="Expose"){
        for(const p of m?[m]:party)grant(h.readers,p);
      }else{
        ensure(m);
        const event=h.attempts.find(a=>includes([a.actor],m)&&a.status===(d==="Allow retry"?"Failed":"Review"));
        ensure(event,"Choose a matching attempt.");
        if(d==="Allow retry")h.attempts=h.attempts.filter(a=>a!==event);
        else if(d==="Decline")event.status="Failed";
        else{
          const p=roomState?.data.locations[m.id];
          const pin=p&&await loadPin(tx,c.campaign,p.map);
          const field=p&&pin&&await selected(tx,c,{map:p.map,pin:pin.revision},data);
          ensure((!roomState||p?.owner===m.owner)&&contact(h,p,field?.area,p&&field?.vision(p,m)),"The Character is no longer there.");
          await apply(tx,h,event);
        }
      }
      h.version++;
      if(!prep)await logEvent(tx,c,d+" · "+h.name,o.reason,m?.id);
    }
  }
  await save(tx,c,stored.revision,data);
  if(battle&&saved){
    battle.token=randomUUID();
    await persist(tx,c,saved.revision,battle);
    await recordEvents(tx,c,saved.revision,battle,[{summary:message,actors:[],private:true,evidence:o},...fallen]);
  }
  return {message};
}
