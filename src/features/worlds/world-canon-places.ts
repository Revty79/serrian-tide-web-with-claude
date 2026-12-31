/** A copy of an official World is a set of new records, so hidden content is left out instead of kept and masked. */
const privateKeys=new Set(["godNotes","god_notes","privateNotes","private_notes","creatorNotes","notes"]);
const foreignLinks=new Set(["shopId","shopLocationId","permanentShopId","cultureId","governmentId","loreId","loreVersionId","historyVersionId","calendarSource","sourceDating","datingSystemId","calendarId","realmId"]);
export const canonUuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function canonOrdinaryContent(input:unknown):unknown {
  if(Array.isArray(input))return input.map(canonOrdinaryContent).filter(value=>value!==undefined);
  if(!input||typeof input!=="object")return input;
  const row=input as Record<string,unknown>;
  if(row.protected===true&&typeof row.startYear==="number"&&typeof row.endYear==="number"&&typeof row.account==="string"&&typeof row.status==="string")return undefined;
  if(typeof row.visibility==="string"&&["protected","secret","god-only"].includes(row.visibility))return undefined;
  const out:Record<string,unknown>={};
  for(const [key,value]of Object.entries(row)){
    if(key==="source"&&value&&typeof value==="object"&&"kind"in value&&["legacy","manual","blank","generated","imported","regenerated"].includes(String(value.kind))){out[key]={kind:"manual"};continue;}
    if(privateKeys.has(key)&&typeof value==="string"){out[key]="";continue;}
    if(foreignLinks.has(key)){out[key]=null;continue;}
    const next=canonOrdinaryContent(value);if(next!==undefined)out[key]=next;
  }
  return out;
}

/** One saved place, settlement or town location as its new owner receives it. */
export function canonPlaceRow(input:Record<string,unknown>,actorId:string):Record<string,unknown>{
  const value=canonOrdinaryContent(structuredClone(input)) as Record<string,unknown>;
  for(const key of ["god_notes","private_notes","archive_reason"])if(key in value)value[key]="";
  for(const key of ["author_id","created_by_user_id","updated_by_user_id"])if(key in value)value[key]=actorId;
  for(const key of ["culture_id","government_id"])if(key in value)value[key]=null;
  if(typeof value.revision==="number")value.revision=1;
  for(const key of ["created_at","updated_at"])if(key in value)value[key]=new Date().toISOString();
  return value;
}
export function canonReferencedIds(value:unknown,into=new Set<string>()):Set<string>{
  if(typeof value==="string"&&canonUuid.test(value))into.add(value);
  else if(typeof value==="string"){const resource=/^([a-z][a-z-]*):([a-f0-9-]{36})(:[0-9]+)?$/i.exec(value);if(resource&&canonUuid.test(resource[2]))into.add(resource[2]);}
  else if(value&&typeof value==="object")for(const [key,child]of Object.entries(value)){if(canonUuid.test(key))into.add(key);canonReferencedIds(child,into);}
  return into;
}
export function remapCanonIds(value:unknown,ids:ReadonlyMap<string,string>):unknown{
  if(typeof value==="string"){const direct=ids.get(value);if(direct)return direct;const resource=/^([a-z][a-z-]*):([a-f0-9-]{36})(:[0-9]+)?$/i.exec(value);return resource&&ids.has(resource[2])?resource[1]+":"+ids.get(resource[2])+(resource[3]??""):value;}
  if(Array.isArray(value))return value.map(child=>remapCanonIds(child,ids));
  if(!value||typeof value!=="object")return value;
  return Object.fromEntries(Object.entries(value).map(([key,child])=>[ids.get(key)??key,remapCanonIds(child,ids)]));
}
