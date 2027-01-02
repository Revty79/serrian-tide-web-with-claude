import {MODIFIER_ATTRIBUTE_KEYS,MODIFIER_ROLL_TARGETS,type ModifierRollTarget} from "@/features/mechanical-effects/models";

/** What the G.O.D. can give someone for a while. "note" is anything the site can't count. */
export const lastingChanges=["all","attack","defense","dodge","next:all","next:attack","next:defense","damage","soak","initiative","movement",...MODIFIER_ATTRIBUTE_KEYS,"note"] as const;
export type LastingChange=typeof lastingChanges[number];
export const isRollChange=(what:string):what is ModifierRollTarget=>Object.hasOwn(MODIFIER_ROLL_TARGETS,what);
