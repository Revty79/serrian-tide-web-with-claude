import {z} from "zod";
import {settings} from "./policy";
import {point} from "@/features/tabletop-map/model";
import {DAMAGE_TYPES} from "@/features/damage-types/damage-types";
import {RUNTIME_DURATION_KINDS} from "@/features/mechanical-effects/models";
import {CHARACTER_MAGIC_SYSTEMS} from "@/features/active-state/active-mana";
import {lastingChanges} from "./lasting-changes";
import type {Delay} from "./delay";

const positive=z.int().positive().max(2147483647);
const id=z.int().min(-2147483647).max(2147483647).refine(x=>x!==0);
const reason=z.string().trim().min(1).max(600);
const label=z.string().trim().min(1).max(120);
const size=z.int().min(1).max(32);
const fact=z.number().positive().max(1e9);
/** What someone threw with their own dice. 00 is 100. */
const dice=z.int().min(1).max(100).optional();
const delay=z.strictObject({round:positive,at:z.number().nonnegative().max(1e6).optional()}) satisfies z.ZodType<Delay>;
export const entrant=z.strictObject({
  character:id.optional(),creature:positive.optional(),side:z.enum(["ally","enemy","neutral"]),hidden:z.boolean(),
  mode:label.optional(),at:point.optional(),width:size,height:size,
  ruling:z.strictObject({dexterity:fact,movement:fact,reason}).optional()
}).refine(e=>!!e.character!==!!e.creature);
export type Entrant=z.infer<typeof entrant>;
export const selection=z.strictObject({key:z.string().regex(/^[a-f0-9]{64}$/),target:id,mode:z.enum(["melee","ranged"]).optional(),
  // Where each area starts, in the order of the Spell's areas, and where it points.
  areas:z.array(z.strictObject({at:point,toward:point.optional()})).max(100).optional(),
  // Who an area passes over (Exclude Target), and who it reaches anyway (Include Target).
  leaveOut:z.array(id).max(100).optional(),add:z.array(z.strictObject({id,as:z.enum(["ally","enemy"]).optional()})).max(100).optional(),
  position:reason.optional(),spell:z.array(z.array(id).max(100)).max(100).optional(),
  gear:z.strictObject({quantity:positive,destination:positive.optional(),ruling:z.strictObject({cost:z.number().nonnegative(),reason}).optional()}).optional(),
  distance:z.number().nonnegative().optional(),rounds:positive.optional(),firingMode:positive.optional(),duration:positive.optional(),aim:z.int().nonnegative().optional(),
  hands:z.union([z.literal(1),z.literal(2)]).optional(),
  // Who else this one attack hits, besides its target.
  others:z.array(id).max(100).optional(),
  // The Hit Location they aim at.
  called:z.int().min(0).max(9).optional(),
  // The part that healing starts with, by its name. What that part doesn't need moves on.
  heal:label.optional(),
  // How many of its components the caster uses. Each one takes Mana off.
  components:z.int().min(0).max(100).optional(),
  // When a Spell goes off that was made to wait.
  delay:delay.optional(),
  // Short of Mana, and casting anyway. If the Spell works it takes hit points.
  risk:z.literal(true).optional()});
export type Selection=z.infer<typeof selection>;
export const pick=z.strictObject({source:label,target:id.optional(),use:selection.extend({review:z.string().regex(/^[a-f0-9]{64}$/)}).optional(),path:z.array(point).min(1).max(128).optional(),
  // Walking, flying and so on, as it is written on them.
  mode:label.optional(),dice});
export type PickAction=z.infer<typeof pick>;
const change={actor:id,reason};
const amount=z.number().nonnegative().max(1e9);
const correction=z.discriminatedUnion("kind",[
  z.strictObject({kind:z.literal("mana"),system:label,spent:amount}),
  z.strictObject({kind:z.literal("damage"),key:z.string().max(256),value:amount,includeTotal:z.boolean()}),
  z.strictObject({kind:z.literal("condition"),name:label,description:reason}),
  z.strictObject({kind:z.literal("remove"),id:positive})
]);
const recipients=z.array(positive).min(1).max(100);
const whole=z.int().nonnegative().max(2147483647);
const reward=z.discriminatedUnion("kind",[
  z.strictObject({kind:z.literal("encounter"),amountPerCharacter:positive,recipientCharacterIds:recipients}),
  z.strictObject({kind:z.literal("npc"),defeatedParticipantId:positive,recipientCharacterIds:recipients,
    amountPerCharacter:whole,famePerCharacter:amount}),
  z.strictObject({kind:z.literal("creature"),defeatedParticipantId:id,recipientCharacterIds:recipients,
    mode:z.enum(["killer-only","full-to-each","shared-split"]),credit:positive.optional(),value:whole.optional()}),
  z.strictObject({kind:z.literal("creature-kill-fame"),defeatedParticipantId:id,killerCharacterId:positive})
]);
export const order=z.discriminatedUnion("op",[
  z.strictObject({op:z.literal("start"),title:label,prepared:positive.optional(),people:z.array(entrant).min(1).max(100),
    map:z.uuid().optional(),pin:positive.optional(),feet:fact.optional(),scaleReason:reason.optional()}),
  z.strictObject({op:z.literal("correct"),...change,review:selection.shape.key,correction}),
  z.strictObject({op:z.literal("policy"),settings,reason}),
  z.strictObject({op:z.literal("standing"),actor:id,ordinary:z.enum(["ask","hold","pass"]),reaction:z.enum(["ask","decline","dodge"])}),
  z.strictObject({op:z.literal("assign"),actors:z.array(id).min(1).max(100),reason,behavior:z.enum(["ask","hold","pass","strike","approach"]),
    reaction:z.enum(["ask","decline","dodge"]),foes:z.array(id).max(100),overrides:settings.shape.overrides}),
  z.strictObject({op:z.literal("take"),actors:z.array(id).min(1).max(100),manual:z.boolean(),reason}),
  z.strictObject({op:z.literal("assist"),fingerprint:selection.shape.key,automatic:z.boolean()}),
  z.strictObject({op:z.literal("join"),people:z.array(entrant).min(1).max(100),nextRound:z.boolean(),reason}),
  z.strictObject({op:z.literal("leave"),...change}),
  z.strictObject({op:z.literal("yield"),...change}),
  z.strictObject({op:z.literal("return"),...change}),
  z.strictObject({op:z.literal("condition"),...change,status:z.enum(["incapacitated","dead","able"]),treatment:z.enum(["zero","preserve"]).optional()}),
  z.strictObject({op:z.literal("wake"),actor:id,target:z.number().min(-100000).max(100000).optional()}),
  z.strictObject({op:z.literal("balance"),...change,value:z.number()}),
  z.strictObject({op:z.literal("freeze"),...change,aware:z.boolean()}),
  z.strictObject({op:z.literal("recover"),...change,mayStop:z.boolean()}),
  z.strictObject({op:z.literal("disposition"),actor:id,resume:z.boolean()}),
  z.strictObject({op:z.literal("giveUp"),actor:id}),
  z.strictObject({op:z.literal("giveLife"),actor:id,system:z.enum(CHARACTER_MAGIC_SYSTEMS),kind:z.enum(["hit-points","constitution"]),amount:positive.max(100000)}),
  z.strictObject({op:z.literal("choose"),actor:id,pick}),
  z.strictObject({op:z.literal("askCost"),actor:id,selection}),
  z.strictObject({op:z.literal("ruleCost"),request:positive,cost:z.number().nonnegative().nullable(),reason}),
  z.strictObject({op:z.literal("range"),actor:id,selection}),
  z.strictObject({op:z.literal("distance"),request:id,accept:z.boolean(),reason,modifier:z.number().nonnegative().optional(),
    // Who else it hits, when they asked for more than one, or when it fills an area.
    others:z.array(id).max(100).optional()}),
  z.strictObject({op:z.literal("sourceRule"),...change,key:selection.shape.key,cost:fact.optional(),
    method:z.string().min(1).max(64),target:z.number().min(-100000).max(100000).optional(),usable:z.boolean()}),
  z.strictObject({op:z.literal("offer"),...change,label,cost:fact}),
  // Something other than a blow: a door, a thing on the ground, something handed over or traded, or another Form.
  // A player asks what it costs. The G.O.D. says so right away for those they play.
  z.strictObject({op:z.literal("ask"),actor:id,key:z.string().regex(/^[a-f0-9]{64}$/),amount:positive.max(1000).optional(),
    cargo:z.strictObject({item:positive,instance:positive.nullable(),amount:positive.max(1000)}).optional(),cost:z.number().min(0).max(1e9).optional(),reason:reason.optional()}),
  z.strictObject({op:z.literal("allow"),request:z.uuid(),allow:z.boolean(),cost:z.number().min(0).max(1e9).optional(),reason:reason.optional()}),
  z.strictObject({op:z.literal("grappling"),...change,value:z.number().min(-100000).max(100000)}),
  z.strictObject({op:z.literal("grip"),work:positive,success:z.boolean(),reason}),
  z.strictObject({op:z.literal("hands"),...change,hands:z.enum(["one-handed","two-handed"])}),
  z.strictObject({op:z.literal("release"),...change}),
  z.strictObject({op:z.literal("poison"),...change,name:label,amount:fact,every:z.enum(["combat-rounds","combat-steps"]),times:positive.max(1000),
    first:z.enum(["immediate","next-interval"]),location:z.int().min(0).max(9).optional(),checked:z.boolean()}),
  // Hurt or healed by the G.O.D., without an attack: a fall, a fire, or Health that was lost by mistake.
  z.strictObject({op:z.literal("injure"),actor:id,name:label,amount:z.number().gt(0).max(1e9),type:z.enum(DAMAGE_TYPES).exclude(["Poison"]).optional(),location:z.int().min(0).max(9).optional(),protected:z.boolean(),
    /** What reaches a part that their armor covers only in some places (ruling 37). */
    partly:z.number().min(0).max(1e9).optional(),reason}),
  // Without an amount, all their Health.
  z.strictObject({op:z.literal("mend"),actor:id,amount:z.number().gt(0).max(1e9).optional(),way:z.enum(["full-body","part","moves-on"]),part:z.string().max(256).optional(),reason}),
  // What a critical failure cost the bow, crossbow or gun, and what a piece of gear has left.
  z.strictObject({op:z.literal("strain"),id:z.string().min(1).max(60),amount:z.int().min(0).max(100000)}),
  z.strictObject({op:z.literal("durability"),...change,item:positive,instance:positive.nullable(),left:z.int().min(0).max(100000)}),
  z.strictObject({op:z.literal("cure"),...change,poison:positive}),
  z.strictObject({op:z.literal("giveBack"),...change,use:positive}),
  z.strictObject({op:z.literal("affect"),...change,name:label,what:z.enum(lastingChanges),amount:z.int().min(-1000).max(1000).refine(x=>x!==0).optional(),
    note:reason.optional(),lasts:z.enum(RUNTIME_DURATION_KINDS),times:positive.max(1000).optional()}),
  z.strictObject({op:z.literal("unaffect"),...change,effect:z.string().regex(/^(modifier|condition):\d{1,10}$/)}),
  z.strictObject({op:z.literal("side"),actor:id,side:entrant.shape.side}),
  z.strictObject({op:z.literal("load"),...change,movement:z.number().min(0).max(100).nullable()}),
  z.strictObject({op:z.literal("stop"),...change}),
  z.strictObject({op:z.literal("award"),...change}),
  z.strictObject({op:z.literal("reset"),reason}),
  z.strictObject({op:z.literal("resolve"),areas:z.array(z.strictObject({work:positive,
    // Everyone standing there, with the size when the rules leave it open, or exactly these participants.
    groups:z.array(z.union([z.array(id).max(100),z.strictObject({size:z.number().positive().max(100000).optional()})])).max(100)})).max(100).optional(),
    // What the surroundings do to a Spell: how strong it is here, in percent. 100 changes nothing.
    surroundings:z.array(z.strictObject({work:positive,percent:z.number().min(0).max(1000),reason:z.string().trim().max(300)})).max(100).optional()}),
  z.strictObject({op:z.literal("ruleDefense"),work:positive,reaction:positive,success:z.boolean(),reason}),
  z.strictObject({op:z.literal("ruleAway"),work:positive,target:id,lands:z.boolean(),reason}),
  z.strictObject({op:z.literal("incoming"),work:positive,effect:positive,reason,
    decision:z.enum(["location","damage","healing","allow","prevent"]),amount:z.number().min(0).max(1e9).optional(),
    location:z.int().min(0).max(9).optional()}),
  z.strictObject({op:z.literal("ruleHit"),work:positive,effect:positive,location:z.int().min(0).max(9),damage:z.number().nonnegative().optional(),
    injury:label.optional(),defeated:z.boolean(),xp:z.number().nonnegative().optional(),reason}).refine(s=>s.defeated||s.xp===undefined),
  z.strictObject({op:z.literal("ruleEffect"),work:positive,decision:z.enum(["approve","decline","record"]),effect:positive.optional(),outcome:reason.optional(),reason}),
  // Who a Spell brings back to life, and for how many Rounds when they live only as long as it lasts.
  z.strictObject({op:z.literal("revive"),work:positive,effect:positive,people:z.array(id).min(1).max(100),rounds:positive.max(1000).optional(),reason}),
  z.strictObject({op:z.literal("endSpell"),work:positive,reason}),
  // A Spell without damage failed and strikes back. The G.O.D. says what it does to its caster.
  z.strictObject({op:z.literal("backlash"),work:positive,effect:positive,mana:z.boolean(),out:z.boolean(),other:z.string().trim().max(400),reason}),
  // The caster of a Spell that waits changes its moment, lets it go off now, or withdraws it.
  z.strictObject({op:z.literal("delay"),actor:id,work:positive,until:z.union([z.enum(["now","withdraw"]),delay])}),
  z.strictObject({op:z.literal("permit"),opportunity:positive,mode:z.enum(["tackle","intervention"]),label,reason,
    cost:fact.optional(),target:z.number().min(-100000).max(100000).optional()}),
  z.strictObject({op:z.literal("awareness"),opportunity:positive,allow:z.boolean(),reason}),
  // The same answer for everyone who isn't aimed at and could still step in.
  z.strictObject({op:z.literal("nobodyElse")}),
  z.strictObject({op:z.literal("respond"),actor:id,opportunity:positive,choice:z.string().min(1).max(160),path:z.array(point).min(1).max(128).optional(),dice}),
  // The G.O.D. confirms what a player threw with their own dice, or corrects a roll that doesn't count yet.
  z.strictObject({op:z.literal("roll"),roll:positive,total:dice,reason:reason.optional()}),
  z.strictObject({op:z.literal("step")}),
  z.strictObject({op:z.literal("round")}),
  z.strictObject({op:z.literal("pause"),paused:z.boolean()}),
  z.strictObject({op:z.literal("reveal"),actor:id,visible:z.boolean()}),
  z.strictObject({op:z.literal("grant"),reward,reason}),
  z.strictObject({op:z.literal("finish"),reason}),
  z.strictObject({op:z.literal("reconcile"),reason}),
  // Another Scene is played first, and this fight waits exactly as it is.
  z.strictObject({op:z.literal("setAside")}),
  z.strictObject({op:z.literal("takeUp")}),
]);
export type Order=z.infer<typeof order>;
export const battle=z.strictObject({kind:z.literal("battle"),token:z.uuid().optional(),order});
export type Command=z.infer<typeof battle>;
