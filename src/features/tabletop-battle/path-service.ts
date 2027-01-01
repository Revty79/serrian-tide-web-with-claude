import "server-only";
import {warnBeforeEntry} from "@/features/tabletop-environment/adjudication";
import {allowed,fighters,occupants} from "@/features/tabletop-environment/hazard-policy";
import {enterHazards,type Arrival} from "@/features/tabletop-environment/danger";
import {endPendingInitiativeAction} from "@/features/tabletop-operations/initiative-runtime";
import {runtime} from "./clock";
import {roll} from "./rolls";
import {measurePath} from "@/features/tabletop-operations/tactical-path";
import {readTimingLimbsInTransaction} from "@/features/tabletop-operations/combat-injury-timing-service";
import {ensure,type Context,type Tx} from "@/features/tabletop-session/authority";
import {save} from "@/features/tabletop-interaction/records";
import {canSee} from "@/features/tabletop-interaction/model";
import {index,same,type Point} from "@/features/tabletop-map/model";
import {movementInjuryTiming} from "@/features/tabletop-operations/combat-injury-timing";
import {observe} from "@/features/tabletop-environment/memory";
import {roster} from "@/features/tabletop-session/authority";
import {store} from "@/features/tabletop-map/records";
import {arrive} from "@/features/tabletop-map/motion-path";
import {site,occupies,type Site} from "./admission";
import {pace} from "./load";
import {recognized,actor,type Actor,type Battle,type Entry,type Locked,type Work} from "./state";
import {arrivals,competing,contest,land,overlaps} from "./travel";

type Board=NonNullable<Site>;
// "leaving" are those whose squares are free by the time this one gets there.
function layout(s:Board,b:Battle,a:Actor,preview:boolean,leaving:number[]=[]){
  const {area,field,table,scene}=s;
  const viewer=preview&&a.player?{id:a.id,owner:a.player}:undefined;
  const visible=a.player&&a.at?s.vision(a.at,{id:a.id,owner:a.player}):undefined;
  const occupants=b.actors.filter(p=>p.id!==a.id&&!leaving.includes(p.id)&&!p.waiting&&!p.absent&&(!viewer||recognized(p,a)));
  const occupied=new Set<number>();
  for(const [id,p] of Object.entries(table.locations))if(p.map===field.map&&Number(id)!==a.id&&!leaving.includes(Number(id)))occupied.add(index(p,area.width));
  for(const t of scene.targets){
    if(t.type!=="person"||t.where?.map!==field.map||viewer&&!canSee(t,viewer))continue;
    if(!b.actors.some(p=>p.id===t.person?.npc||p.id===t.saved))occupied.add(index(t.where,area.width));
  }
  return {width:area.width,height:area.height,wrap:s.wrap,feet:field.feet,footprint:{width:a.width,height:a.height},obstacles:[],
    clearCell(x:number,y:number){
      const code=index({x,y},area.width);
      return allowed(scene,field.map,{id:a.id,owner:a.player??""},{x,y})&&(!visible||visible.has(code))&&area.cell({x,y}).clear&&!occupied.has(code)&&!occupants.some(p=>occupies(p,x,y));
    }};
}

export async function planRoutes(tx:Tx,c:Context,b:Battle,group:Locked[]){
  if(!group.some(d=>d.pick.source==="move"))return;
  const s=await site(tx,c,b.field);
  ensure(s);
  for(const d of group){
    if(d.pick.source!=="move")continue;
    const a=actor(b,d.actor);
    ensure(a.at&&d.pick.path?.length);
    const {capacity,load,speed}=await pace(tx,c,b,a);
    ensure(!load.unknown,load.note+" Ask the G.O.D. to set how fast "+a.name+" can move.");
    ensure(speed>0,a.name+" carries too much to move.");
    a.capacity=capacity;
    const limbs=await readTimingLimbsInTransaction(tx,b.encounter,a.id);
    try{
      const plan=measurePath(layout(s,b,a,true),[a.at,...d.pick.path],speed,limbs);
      ensure(!d.route||d.route.cost===plan.cost);
      d.route={...plan,through:0};
    }catch{
      ensure(false,"That path is unavailable. Choose nearby clear squares or ask the G.O.D. to review movement.");
    }
  }
}

const captives=(b:Battle,a:Actor)=>b.actors.filter(p=>p.heldBy===a.id&&p.at&&!p.absent&&!p.waiting);

/** One square for one person. A Dodge has no action on the clock, so it has no work. */
type Mover={id:number;step:{from:Point;to:Point;feet:number};box:Point&{width:number;height:number};work?:Work};
/** Everyone whose next square is free when they get there. */
function unhindered<T extends Mover>(s:Board,b:Battle,due:T[]){
  return due.filter(m=>{
    const a=actor(b,m.id);
    if(!a.at||!same(m.step.from,a.at))return false;
    try{
      measurePath(layout(s,b,a,false),[a.at,m.step.to],a.capacity.baseMovement,[]);
      // Whoever they are holding comes along, each into the space just left.
      let spot=m.step.from;
      const held=captives(b,a);
      for(const p of held){
        measurePath(layout(s,b,p,false,[a.id,...held.map(h=>h.id)]),[spot],1,[]);
        spot=p.at!;
      }
      return true;
    }catch{return false;}
  });
}

export async function settlePaths(tx:Tx,c:Context,b:Battle,ruling?:{actor:number;reason:string}){
  const due=arrivals(b);
  const logs:Entry[]=[];
  if(!due.length){ensure(!ruling);return logs;}
  const s=await site(tx,c,b.field);
  ensure(s);
  const clear=unhindered(s,b,due);
  const losers=new Set(due.filter(m=>!clear.includes(m)).map(m=>m.id));
  if(ruling){
    const previous=b.conflict;
    ensure(previous&&previous.tied.includes(ruling.actor));
    const win=clear.find(m=>m.id===ruling.actor);
    ensure(win);
    for(const id of previous.ids)losers.add(id);
    for(const m of clear)if(m!==win&&overlaps(m.box,win.box))losers.add(m.id);
    const left=clear.filter(m=>!losers.has(m.id)&&previous.tied.includes(m.id));
    const tied=left.filter(m=>left.some(p=>p!==m&&overlaps(p.box,m.box))).map(m=>m.id);
    b.conflict=tied.length?{...previous,ids:[...losers],tied}:undefined;
    logs.push({summary:"G.O.D. resolved a tied claim for "+actor(b,ruling.actor).name,actors:[ruling.actor],evidence:ruling});
  }else{
    const records=new Map<number,Awaited<ReturnType<typeof roll>>>();
    for(const m of competing(clear))records.set(m.id,await roll(tx,c,b,m.id,"Contested space"));
    const {rolls,tied,lost}=contest(clear,id=>records.get(id)!.resultTotal);
    for(const id of lost)losers.add(id);
    for(const m of clear)if(rolls[m.id])logs.push({summary:actor(b,m.id).name+" rolled "+rolls[m.id]+" for the contested space.",
      actors:[m.id],evidence:{roll:records.get(m.id),to:m.step.to}});
    if(tied.length)b.conflict={ids:[...losers],tied,rolls};
  }
  if(b.conflict)return logs;
  await take(tx,c,b,s,due,losers,logs);
  return logs;
}

/** Everyone takes their square, apart from the losers, who stay where they are. It gives back who was stopped by what they entered. */
async function take(tx:Tx,c:Context,b:Battle,s:Board,due:Mover[],losers:Set<number>,logs:Entry[]){
  let changed=false,npcs=false,environment=false;
  const players=(await roster(tx,c,c.scene)).filter(m=>!m.npc);
  // Everyone lands before anything goes off, so a trap reaches all who stand in it, and only once.
  const landed:(Arrival&{from:Point;a:Actor;walker:Mover})[]=[];
  for(const m of due){
    const a=actor(b,m.id);
    if(!losers.has(m.id)&&a.player){
      // This step is already paid for. Whoever senses danger ends it on the last safe square.
      const warning=await warnBeforeEntry(tx,c,s.scene,{id:a.id,owner:a.player},s.field.map,
        {from:m.step.from,to:m.step.to,width:a.width,height:a.height,encounter:b.encounter});
      environment||=warning.checked;
      if(warning.stop)losers.add(m.id);
    }
    const move=!losers.has(m.id);
    logs.push(m.work?land(b,m.work,move):{actors:[a.id],summary:a.name+(move?" moved "+Number(m.step.feet.toFixed(3))+" ft while dodging.":" found no room to move while dodging."),
      evidence:{step:m.step}});
    if(!move)continue;
    const steps=[{a,from:m.step.from,to:m.step.to}];
    for(const p of captives(b,a)){
      steps.push({a:p,from:p.at!,to:steps.at(-1)!.from});
      logs.push({actors:[p.id],summary:p.name+" was dragged along by "+a.name+".",evidence:{to:steps.at(-1)!.to},private:p.hidden||a.hidden});
    }
    for(const {a,from,to} of steps){
      a.at=to;
      landed.push({id:a.id,owner:a.player??"",width:a.width,height:a.height,from,to,a,walker:m});
    }
  }
  const {entered,stopped}=await enterHazards(tx,c,s.scene,s.field.map,landed,h=>occupants(h,fighters(b)),b.encounter);
  environment||=entered.size>0;
  for(const {a,from,to,walker} of landed){
    if(entered.has(a.id))logs.push({actors:[a.id],summary:"Entered an environmental effect.",private:true,evidence:{at:to,stop:stopped.has(a.id)}});
    const {work}=walker;
    if(stopped.has(a.id)&&work?.route){
      if(b.engine.pendingActions.some(p=>p.id===work.id&&p.status==="active"))b.engine=endPendingInitiativeAction(b.engine,work.id);
      work.route.through=work.route.steps.length;
    }
    if(a.player){
      const p=s.table.locations[a.id];
      ensure(p&&p.owner===a.player&&p.map===s.field.map&&same(p,from));
      arrive(s.table,p,to,s.pin.revision,s.area.width,s.wrap,players,s.vision);
      changed=true;
    }else{
      const t=s.scene.targets.find(t=>t.type==="person"&&(t.person?.npc===a.id||t.saved===a.id));
      if(t?.where){Object.assign(t.where,to);npcs=true;}
    }
  }
  if(changed||npcs)await observe(tx,c,s.table,s.scene,s,players);
  if(changed)await store(tx,c,"scene",s.revision,s.table);
  if(npcs||environment)await save(tx,c,s.interactionsRevision,s.scene);
  return stopped;
}

/** How far someone may move while they dodge: what one Initiative covers, half of it with a disabled leg (owner's ruling of January 1, 2027). */
export async function dodgeReach(tx:Tx,c:Context,b:Battle,id:number){
  const a=actor(b,id);
  if(!b.field||!a.at||a.heldBy)return;
  try{
    const {capacity,load,speed}=await pace(tx,c,b,a);
    const limbs=await readTimingLimbsInTransaction(tx,b.encounter,a.id);
    const stays=load.unknown?load.note+" The G.O.D. sets it under Manage participant.":speed>0?undefined:a.name+(capacity.baseMovement>0?" can't move with what they carry.":" can't move.");
    return {speed,limbs,feet:stays?0:speed/movementInjuryTiming(1,limbs).initiativeCost,stays};
  }catch(error){
    if(!(error instanceof Error)||"query" in error)throw error;
  }
}
export async function planDodge(tx:Tx,c:Context,b:Battle,id:number,path:Point[]){
  const a=actor(b,id),reach=await dodgeReach(tx,c,b,id),s=await site(tx,c,b.field);
  ensure(a.at&&reach&&!reach.stays&&s,reach?.stays??a.name+" can't move while dodging.");
  let plan;
  try{plan=measurePath(layout(s,b,a,true),[a.at,...path],reach.speed,reach.limbs);}
  catch{ensure(false,"That path is unavailable. Choose nearby clear squares or ask the G.O.D. to review movement.");}
  ensure(plan.feet<=reach.feet+1e-6,a.name+" can move up to "+Number(reach.feet.toFixed(3))+" ft while dodging.");
}
/** Everyone who moves while dodging does it at the same moment, square by square. Two who want the same square roll for it, and after a tie neither gets it. */
async function moveDodgers(tx:Tx,c:Context,b:Battle,dodgers:NonNullable<NonNullable<Battle["responding"]>["dodgers"]>){
  const logs:Entry[]=[];
  let moving=dodgers.map(d=>({...d,path:[...d.path]}));
  while(moving.length){
    const s=await site(tx,c,b.field);
    ensure(s);
    const due=moving.map(({actor:id,path})=>{
      const a=actor(b,id),to=path.shift()!,gap=Math.abs(to.x-a.at!.x),dx=s.wrap?Math.min(gap,s.area.width-gap):gap;
      return {id,step:{from:a.at!,to,feet:s.field.feet*Math.hypot(dx,to.y-a.at!.y)},box:{...to,width:a.width,height:a.height}};
    });
    const clear=unhindered(s,b,due),losers=new Set(due.filter(m=>!clear.includes(m)).map(m=>m.id)),rolls=new Map<number,number>();
    for(const m of competing(clear)){
      const record=await roll(tx,c,b,m.id,"Contested space");
      rolls.set(m.id,record.resultTotal);
      logs.push({summary:actor(b,m.id).name+" rolled "+record.resultTotal+" for the contested space.",actors:[m.id],evidence:{roll:record,to:m.step.to}});
    }
    const {tied,lost}=contest(clear,id=>rolls.get(id)!);
    for(const id of [...tied,...lost])losers.add(id);
    const stopped=await take(tx,c,b,s,due,losers,logs);
    moving=moving.filter(m=>m.path.length&&!losers.has(m.actor)&&!stopped.has(m.actor));
  }
  // Moving is no way out of a blow. It follows them, and only the Dodge itself avoids it.
  for(const {actor:id,work} of dodgers){
    const w=b.work.find(w=>w.id===work);
    if(w?.cell)w.cell=actor(b,id).at;
  }
  return logs;
}
/** Everyone at this point has answered. Whoever moves while dodging does so now. */
export async function answered(tx:Tx,c:Context,b:Battle){
  const {events=[],dodgers=[]}=b.responding??{};
  delete b.responding;
  if(!dodgers.length)return events;
  // The last answer can be a Player's. The table moves everyone, and rolls for whoever needs it.
  const {ownerUserId}=await runtime(tx,c,b.encounter);
  return [...events,...await moveDodgers(tx,{...c,user:ownerUserId,player:undefined},b,dodgers)];
}
