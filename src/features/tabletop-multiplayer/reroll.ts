import "server-only";
import {sql} from "drizzle-orm";
import {current,persist,recordEvents} from "@/features/tabletop-battle/records";
import {actor,type Battle} from "@/features/tabletop-battle/state";
import {answerCalledCheckAgainInTransaction} from "@/features/tabletop-operations/called-check-service";
import {revealedCombatRollPredicate} from "@/features/tabletop-operations/declaration-checkpoint-service";
import type {PercentileResolution} from "@/features/tabletop-operations/percentile-resolution";
import {keepSecondRollInTransaction,rollAgainInTransaction} from "@/features/tabletop-operations/roll-runtime-service";
import {ensure,notify,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import type {Operation} from "@/features/tabletop-session/commands";
import {guardPlay} from "./holds";
import {shareNewRolls} from "./privacy";
import {ownDice,throwing} from "./dice";
import {append} from "./state";

// The owner's ruling of January 1, 2027: a second roll costs 1 Quintessence, and its roller chooses which one counts.
type OpenRoll={roll:number;roller:number;name:string;player:string|null;label:string;quintessence:number;first:PercentileResolution;
  /** Thrown, and its roller hasn't chosen yet. */
  second:PercentileResolution|null;thrown:number|null;revision:number;
  /** They threw it with their own dice, and the G.O.D. hasn't confirmed it yet. */
  typed:boolean;
  /** What it belongs to: an action in the fight, a Combat Casting that is still to be answered, or a check the G.O.D. asked for. */
  work:number|null;window:number|null;check:number|null};

/** Every roll of a Character that hasn't counted yet. In a fight that is until the G.O.D. resolves the action.
 * A check counts as open until the next one, or until the G.O.D. has ruled on it. */
export async function openRolls(tx:Tx,c:Context,battle?:Battle){
  if(!c.session)return [];
  const saved=battle??(await current(tx,c))?.data,b=saved&&!saved.reconciled&&saved.scene===c.scene?saved:undefined;
  const works=b?.work.filter(w=>w.declaration&&!w.settled&&!w.aim&&
    b.engine.pendingActions.some(p=>p.id===w.id&&["active","interrupted","completed"].includes(p.status))).map(w=>w.id)??[];
  const unspent=(id:ReturnType<typeof sql>)=>sql`${JSON.stringify(works)}::jsonb @> to_jsonb(${id})`;
  return rows<OpenRoll>(tx,sql`select r.id roll,r.roller_character_id roller,coalesce(h.name,f.display_label) name,case when h.is_npc then null else h.player_user_id end player,r.label,coalesce(p.quintessence,0) quintessence,
      ${JSON.stringify(b?.dice??[])}::jsonb @> to_jsonb(r.id) typed,
      coalesce(m.mechanical_snapshot,r.mechanical_snapshot)->'resolution' "first",s.mechanical_snapshot->'resolution' "second",s.id thrown,coalesce(d.revision,0) revision,
      coalesce(r.pending_action_id,x.pending_action_id) work,o.id "window",q.id "check"
    from campaign_session_roll r
      left join campaign_character h on h.id=r.roller_character_id and h.campaign_id=r.campaign_id and h.archived_at is null
      left join campaign_character_profile p on p.character_id=h.id
      left join campaign_session_encounter_participant f on f.encounter_id=r.encounter_id and f.character_id=r.roller_character_id and f.character_id<0
      left join lateral (select mechanical_snapshot from campaign_session_roll_amendment a where a.roll_id=r.id and a.kind='correction' order by a.id desc limit 1) m on true
      left join lateral (select details,revision from tabletop_live_decision v where v.session_id=r.session_id and v.kind='reroll' and v.subject=r.id::text
        order by v.revision desc limit 1) d on true
      left join campaign_session_roll s on s.id=(d.details->>'second')::int and not jsonb_exists(d.details,'kept')
      left join campaign_session_encounter_reaction x on x.id=r.reaction_id
      left join campaign_session_encounter_action_declaration g on g.pending_action_id=r.pending_action_id
      left join campaign_session_encounter_responder_opportunity o on o.encounter_id=r.encounter_id and o.status='pending' and o.reaction_id is null
        and (${JSON.stringify(b?.casting??{})}::jsonb->>o.id::text)::int=r.id
      left join campaign_session_called_check_request q on q.roll_id=r.id
      left join campaign_session_called_check_batch k on k.id=q.batch_id
    where r.session_id=${c.session} and r.campaign_id=${c.campaign} and r.status='recorded' and r.mechanical_snapshot is not null
      and (p.character_id is not null or f.character_id is not null)
      and not exists(select 1 from campaign_session_roll_amendment a where a.roll_id=r.id and a.kind='void')
      and ${revealedCombatRollPredicate(sql`r.pending_action_id`,sql`r.reaction_id`)}
      and (r.encounter_id=${b?.encounter??null} and (o.id is not null
          or g.defense_resolution_json is null and ${unspent(sql`r.pending_action_id`)}
            and not exists(select 1 from campaign_session_encounter_effect_plan e where e.declaration_id=g.id)
          or x.status='declared' and x.reconciliation_applied_at is null and ${unspent(sql`x.pending_action_id`)})
        or q.status in ('resolved','requires-god-ruling') and q.ruling_text='' and (q.scene_id is null or q.scene_id=${c.scene??null})
          and (h.is_npc or k.visibility<>'god-only')
          and not exists(select 1 from campaign_session_called_check_request l join campaign_session_called_check_batch y on y.id=l.batch_id
            where l.session_id=q.session_id and l.recipient_character_id=q.recipient_character_id and l.roll_id>q.roll_id and (h.is_npc or y.visibility<>'god-only'))
          and (k.idempotency_key !~ '^(event|interaction)-' or exists(select 1 from tabletop_map_state t
            where t.session_id=q.session_id and t.subject='scene:'||q.scene_id||':interactions'
              and (t.details->'events' @> jsonb_build_array(jsonb_build_object('batch',k.id)) or t.details->'requests' @> jsonb_build_array(jsonb_build_object('check',k.id))))))
    order by r.id`);
}

export const shown=({resultTotal:total,finalTarget:needed,succeeded,totalSuccesses,criticalFailure,criticalSuccess}:PercentileResolution)=>({total,needed,
  how:criticalFailure?"Critical failure":criticalSuccess?"Double ott":!succeeded?"Failed":totalSuccesses===1?"1 success":totalSuccesses+" successes"});

/** What someone can still roll again, and between which two rolls they are choosing. The G.O.D. sees their NPCs, and everyone who is choosing. */
export async function secondRolls(tx:Tx,c:Context){
  return (await openRolls(tx,c)).filter(r=>r.roller>0&&(c.player?r.roller===c.player&&r.player===c.user:r.second||!r.player)&&(r.second||r.quintessence>=1))
    .map(({roll,name,label,revision,quintessence,first,second,player})=>({roll,name,label,revision,quintessence,first:shown(first),second:second&&shown(second),theirs:!c.player&&!!player}));
}

async function open(tx:Tx,c:Context,roll:number,choosing:boolean){
  ensure(c.session&&c.status==="active");
  await guardPlay(tx,c.session,{session:c.session,revision:c.playRevision??0});
  const saved=await current(tx,c,true);
  const found=(await openRolls(tx,c,saved?.data)).find(r=>r.roll===roll);
  ensure(found,"That roll already counts.");
  // The G.O.D. can choose for a player who has gone, so a fight never waits for them. They never spend a player's Quintessence.
  ensure(c.player?found.roller===c.player&&found.player===c.user:choosing||!found.player,"That decision belongs to the Player.");
  // A check can be asked for while the G.O.D. decides what someone set off, and that holds them.
  await guardPlay(tx,c.session,{session:c.session,revision:c.playRevision??0},found.roller,!found.check);
  const fight=found.check?undefined:saved;
  ensure(!fight?.data.paused,"The G.O.D. paused combat. Pending decisions are saved.");
  return {found,scope:{campaignId:c.campaign,sessionId:c.session,userId:c.user},fight};
}

async function record(tx:Tx,c:Context,{found,fight}:Pick<Awaited<ReturnType<typeof open>>,"found"|"fight">,summary:string,evidence:object){
  if(!fight)return notify(tx,c,[found.roller]);
  await persist(tx,c,fight.revision,fight.data);
  await recordEvents(tx,c,fight.revision,fight.data,[{summary,actors:[found.roller],private:actor(fight.data,found.roller).hidden,evidence:{roll:found.roll,...evidence}}]);
  await notify(tx,c);
}

export async function reroll(tx:Tx,c:Context,a:Extract<Operation,{kind:"reroll"}>){
  const at=await open(tx,c,a.roll,false),{found,scope}=at;
  ensure(!found.second,"Choose which roll to keep first.");
  const paid=await rows(tx,sql`update campaign_character_profile set quintessence=quintessence-1,updated_at=now()
    where character_id=${found.roller} and quintessence>=1 returning character_id`);
  ensure(paid.length===1,"Another roll costs 1 Quintessence. "+found.name+" has "+found.quintessence+".");
  const roller={id:found.roller,player:found.player};
  // Their own dice wait for the G.O.D. where the Session asks for that. In a fight the action then waits too, whichever roll they keep.
  const waits=!!a.dice&&await ownDice(tx,c,roller,!!at.fight);
  if(waits&&!found.typed)(at.fight!.data.dice??=[]).push(found.roll);
  const second=await rollAgainInTransaction(tx,scope,found.roll,await throwing(tx,c,roller,a.dice));
  await append(tx,c,"reroll",String(found.roll),a.revision,{second});
  if(at.fight)await shareNewRolls(tx,{campaign:c.campaign,session:scope.sessionId},[{id:second,roller:{id:found.roller,player:found.player}}]);
  await record(tx,c,at,found.name+" spent 1 Quintessence to roll again: "+found.label+".",{second});
  return {message:"Rolled again. Choose which roll counts."};
}

export async function keepRoll(tx:Tx,c:Context,a:Extract<Operation,{kind:"keepRoll"}>){
  const at=await open(tx,c,a.roll,true),{found,scope}=at;
  ensure(found.second&&found.thrown,"There is no second roll to choose from.");
  await append(tx,c,"reroll",String(found.roll),a.revision,{second:found.thrown,kept:a.keep});
  if(a.keep==="second"){
    const {resolution}=await keepSecondRollInTransaction(tx,scope,found.roll,found.thrown);
    if(found.check)await answerCalledCheckAgainInTransaction(tx,c.user,found.check,resolution);
  }
  const counts=a.keep==="first"?found.first:found.second;
  await record(tx,c,at,found.name+" kept the "+a.keep+" roll: "+found.label+".",{kept:a.keep,total:counts.resultTotal,outcome:counts.outcome});
  return {message:"The "+a.keep+" roll counts: "+counts.resultTotal+"."};
}
