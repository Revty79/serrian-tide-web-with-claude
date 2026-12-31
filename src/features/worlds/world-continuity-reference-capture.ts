import "server-only";
import {sql,type SQL} from "drizzle-orm";
import type {WorldTransaction} from "./world-access-service";
import {worldContentHash,type WorldSnapshotRow} from "./world-continuity-codec";
import {mandatorySourceCredits,worldRightsSources} from "./source-rights-store";
import {WorldError} from "./world-errors";

/** The rights and catalog entries a published World source depends on, pinned as they were. */
export async function captureWorldReferenceRows(tx:WorldTransaction,worldId:string,catalog:{items:number[];tags:number[]},remainingBytes:number):Promise<WorldSnapshotRow[]>{
 const result:WorldSnapshotRow[]=[];
 let referenceBytes=0,referenceRows=0;
 async function bounded(query:SQL){const size=(await tx.execute<{n:number;bytes:number}>(sql`select count(*)::int n,coalesce(sum(octet_length(s.payload::text)),0)::bigint bytes from (${query}) s`)).rows[0];referenceRows+=Number(size.n);referenceBytes+=Number(size.bytes);if(referenceRows>20000||referenceBytes>remainingBytes)throw new WorldError("The source's pinned metadata exceeds its remaining 20,000-record / 32 MiB release allowance. No partial baseline was created.",413);return(await tx.execute<{payload:Record<string,unknown>}>(query)).rows;}
 function add(table:string,id:string,family:string,payload:Record<string,unknown>){result.push({key:`@${table}:${id}`,tableName:`@${table}`,unitKey:`reference:${table}:${id}`,family,sourceKey:{id},payload,hash:worldContentHash(payload),dependencies:[],referenceOnly:true});}
 const rights=await worldRightsSources(tx,worldId);
 for(const source of rights.sources)add("source_rights",source.id,"source-rights",{id:source.id,subjectKind:source.subjectKind,subjectId:source.subjectId,subjectVersion:source.subjectVersion,ownerId:source.ownerId,reviewRevision:source.reviews[0]?.revision??0,credits:mandatorySourceCredits([source])});
 for(const{payload}of await bounded(sql`select to_jsonb(i) payload from items i where id=any(${sql.param([...new Set(catalog.items)])}::integer[])`))add("catalog_item",String(payload.id),"catalog-dependencies",{id:payload.id,name:payload.name,canonicalId:payload.canonical_id,sourceOwnerId:payload.created_by_user_id,sourceVersion:worldContentHash(payload),credits:payload.credits,catalogScope:payload.catalog_scope});
 // Tags are shared classification metadata under the existing catalog policy;
 // retaining a Tag grants no authority to its underlying Items or mechanics.
 for(const{payload}of await bounded(sql`select to_jsonb(t) payload from item_tags_catalog t where id=any(${sql.param([...new Set(catalog.tags)])}::integer[])`))add("catalog_tag",String(payload.id),"overview",payload);
 return result;
}
