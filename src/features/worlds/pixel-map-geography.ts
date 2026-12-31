import "server-only";
import type {MapDocument,MapObject} from "@/features/map-rendering/map-document";

export function withoutFloorPlanNotes(document:MapDocument){
 if(!document.geography?.some(feature=>feature.floorPlan?.refereeNotes!==undefined))return document;
 return{...document,geography:document.geography.map(feature=>{
  if(feature.floorPlan?.refereeNotes===undefined)return feature;
  const floorPlan={...feature.floorPlan};delete floorPlan.refereeNotes;
  return{...feature,floorPlan};
 })};
}
/** Explicit public labels are authored map text. A private lore association
 * never supplies its name or identifier to the ordinary map projection. */
export function ordinaryMapGeography(document:MapDocument):MapDocument{
 if(document.constructionSources||document.protectedAreas){document={...document};delete document.constructionSources;delete document.protectedAreas;}
 if(!document.geography)return document;
 const visible=new Set(document.layers.filter(l=>l.visible).map(l=>l.id));
 return withoutFloorPlanNotes({...document,geography:document.geography.filter(f=>f.visible&&!f.protected&&visible.has(f.layer)).map(f=>{
  const feature={...f};
  delete feature.mechanics;
  return feature;
 })});
}
export const ordinaryExportObject=(object:MapObject)=>!object.structure?.protected;
export const mapHasBase=(document:MapDocument,layer:string)=>!!document.layers.find(l=>l.id===layer)?.background||!!document.geography?.some(f=>f.layer===layer&&f.visible&&(f.kind==="terrain"||f.kind==="route"));
export function ordinaryMapObject(object:MapObject):MapObject{
 const safe={...object,mechanics:{}};
 if(object.structure?.protected)delete safe.structure;
 return safe;
}
