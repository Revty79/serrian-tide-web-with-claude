"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { itemIllustrations } from "./appearance-service";
import { faceSize } from "./sheet-figure";
import type { SitePicture } from "./site-art";
import { libraryImage } from "./sprite-library-chooser";

type RecordPicture = Awaited<ReturnType<typeof itemIllustrations>>[number];

/** Pictures by record: what somebody uploaded, or else what comes with the site. */
export const useItemIllustrations=(ids:readonly number[],campaignId?:number)=>useRecordPictures("item",ids,campaignId);
export const useCreatureIllustrations=(ids:readonly number[])=>useRecordPictures("creature",ids);
export const useRaceIllustrations=(ids:readonly number[])=>useRecordPictures("race",ids);

function useRecordPictures(kind:"item"|"creature"|"race", ids: readonly number[], campaignId?:number) {
  const [loaded,setLoaded]=useState<{key:string; images:RecordPicture[]}>();
  const idKey = [...new Set(ids)].sort((a,b)=>a-b).join(",");
  const key = `${kind}:${campaignId ?? "catalog"}:${idKey}`;
  useEffect(()=>{
    if(!idKey)return;
    const controller=new AbortController();
    const batch=idKey.split(",");
    const request=async (slice:string[])=>{
      const query=new URLSearchParams();
      if(campaignId)query.set("campaign",String(campaignId));
      for(const id of slice)query.append(kind,id);
      const response=await fetch(`/api/artwork/record-images?${query}`,{signal:controller.signal,cache:"no-store"});
      return response.ok ? await response.json() as RecordPicture[] : [];
    };
    const load=async()=>{
      const images:RecordPicture[]=[];
      for(let start=0;start<batch.length;start+=48) {
        images.push(...await request(batch.slice(start,start+48)));
        if (controller.signal.aborted) return;
        setLoaded({key,images:[...images]});
      }
    };
    void load().catch(()=>{});
    return ()=>controller.abort();
  },[campaignId,idKey,key,kind]);
  return new Map((loaded?.key===key?loaded.images:[]).map(image=>[image.id,image]));
}

export function ItemIllustrationImage({image}:{image?:RecordPicture}) {
  return image ? <Picture image={image} size={64} className="mb-2 h-16 w-16 shrink-0 rounded object-contain"/> : null;
}

/** The site's own pictures are made small by Next.js. Uploaded ones come from the artwork library as they are. */
function Picture({image,size,className}:{image:RecordPicture;size:number;className:string}) {
  return image.ref ? <Image unoptimized width={image.width} height={image.height} src={libraryImage(image.ref)} className={className} alt={image.name}/>
    : <Image width={size} height={size} src={image.src} className={className} alt={image.name}/>;
}

/** A small picture at the start of a library row. The row says the name already. Of a whole person it shows the face. */
export function RowPicture({image}:{image?:RecordPicture}) {
  if (!image) return null;
  return <span className="skill-library__row-picture">{image.src && image.face ? <FacePicture picture={{...image,face:image.face}} size={40}/>
    : <Picture image={{...image,name:""}} size={40} className="h-10 w-10 shrink-0 object-contain"/>}</span>;
}

/** Head and shoulders, out of the picture of a whole person. Any other picture shows whole. */
export function FacePicture({picture:{src,width,height,face},size}:{picture:Pick<SitePicture,"src"|"width"|"height"|"face">;size:number}) {
  const scale=size/faceSize;
  return <span aria-hidden="true" className="relative block shrink-0 overflow-hidden" style={{width:size,height:size}}>{face
    ? <Image width={width} height={height} sizes={`${Math.ceil(width*scale)}px`} src={src} alt="" className="absolute max-w-none" style={{width:width*scale,height:height*scale,left:(size-width*scale)/2,top:size/2-(face+12)*scale}}/>
    : <Image width={size} height={size} src={src} alt="" className="h-full w-full object-contain"/>}</span>;
}

export function CatalogItemIllustration({itemId}:{itemId:number}) {
  const images=useItemIllustrations([itemId]);
  return <ItemIllustrationImage image={images.get(itemId)}/>;
}
