import { z } from "zod";
export const townDraftSchema = z.object({
  name: z.string().trim().min(1,"Give this settlement a name.").max(160), category: z.string().trim().max(120).default("settlement"),
  locationNotes:z.string().max(1000).default(""), description: z.string().max(12000).default(""), background: z.string().max(12000).default(""), population: z.string().max(1200).default(""),
  cultureId: z.uuid().nullable().default(null), governmentId: z.uuid().nullable().default(null), historyIds: z.array(z.uuid()).max(100).default([]), godNotes: z.string().max(12000).default(""),
}).strict().refine(d=>new Set(d.historyIds).size===d.historyIds.length,"Choose each historical account once.");
export type TownDraft = z.infer<typeof townDraftSchema>;
export const emptyTown: TownDraft = {name:"",category:"settlement",description:"",locationNotes:"",background:"",population:"",cultureId:null,governmentId:null,historyIds:[],godNotes:""};
export type TownSummary = {id:string;name:string;category:string;description?:string;locationNotes?:string;revision:number;geographyRevision:number;archived:boolean};
export type TownRecord = TownSummary & {draft:TownDraft;archiveReason?:string};
export type TownReferences = {cultures:{id:string;name:string;archived:boolean}[];governments:{id:string;name:string;archived:boolean}[];history:{id:string;name:string;archived:boolean}[];timelineId:string};
export type TownBundle = {towns:TownSummary[];town:TownRecord|null;references:TownReferences;canEdit:boolean};
const rev=z.number().int().positive();
export const townCommandSchema=z.discriminatedUnion("action",[
  z.object({action:z.literal("save"),requestId:z.uuid(),id:z.uuid().nullable(),revision:rev.nullable(),geographyRevision:rev.nullable(),draft:townDraftSchema}).strict(),
  z.object({action:z.literal("archive"),requestId:z.uuid(),id:z.uuid(),revision:rev,geographyRevision:rev,reason:z.string().max(1000).default("")}).strict(),
  z.object({action:z.literal("restore"),requestId:z.uuid(),id:z.uuid(),revision:rev,geographyRevision:rev}).strict(),
]);
export type TownResult={townId:string;revision?:number};
export type TownCommand=z.infer<typeof townCommandSchema>;
export function matchingTowns(towns:TownSummary[],name:string){const key=name.trim().toLocaleLowerCase();return key?towns.filter(t=>!t.archived&&t.name.trim().toLocaleLowerCase()===key):[];}
