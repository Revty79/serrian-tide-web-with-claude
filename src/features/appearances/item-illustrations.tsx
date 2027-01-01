"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { itemIllustrations } from "./appearance-service";
import { libraryImage } from "./sprite-library-chooser";

type ItemIllustration = Awaited<ReturnType<typeof itemIllustrations>>[number];

export function useItemIllustrations(ids: readonly number[], campaignId?:number) {
  const [loaded,setLoaded]=useState<{key:string; images:ItemIllustration[]}>();
  const idKey = [...new Set(ids)].sort((a,b)=>a-b).join(",");
  const key = `${campaignId ?? "catalog"}:${idKey}`;
  useEffect(()=>{
    if(!idKey)return;
    const controller=new AbortController();
    const batch=idKey.split(",");
    const request=async (slice:string[])=>{
      const query=new URLSearchParams();
      if(campaignId)query.set("campaign",String(campaignId));
      for(const id of slice)query.append("item",id);
      const response=await fetch(`/api/artwork/item-images?${query}`,{signal:controller.signal,cache:"no-store"});
      return response.ok ? await response.json() as ItemIllustration[] : [];
    };
    const load=async()=>{
      const images:ItemIllustration[]=[];
      for(let start=0;start<batch.length;start+=48) {
        images.push(...await request(batch.slice(start,start+48)));
        if (controller.signal.aborted) return;
        setLoaded({key,images:[...images]});
      }
    };
    void load().catch(()=>{});
    return ()=>controller.abort();
  },[campaignId,idKey,key]);
  return new Map((loaded?.key===key?loaded.images:[]).map(image=>[image.id,image]));
}

export function ItemIllustrationImage({image}:{image?:ItemIllustration}) {
  return image ? <Picture image={image} size={64} className="mb-2 h-16 w-16 shrink-0 rounded object-contain"/> : null;
}

/** The site's own pictures are made small by Next.js. Uploaded ones come from the artwork library as they are. */
function Picture({image,size,className}:{image:ItemIllustration;size:number;className:string}) {
  return image.ref ? <Image unoptimized width={image.width} height={image.height} src={libraryImage(image.ref)} className={className} alt={image.name}/>
    : <Image width={size} height={size} src={image.src} className={className} alt={image.name}/>;
}

/** A small picture at the start of a library row. The row says the name already. */
export function ItemRowPicture({image}:{image?:ItemIllustration}) {
  return image ? <span className="skill-library__row-picture"><Picture image={{...image,name:""}} size={40} className="h-10 w-10 object-contain"/></span> : null;
}

/** What an Item shows as long as nobody gave it a picture of its own. */
export function StandardItemPicture({itemId}:{itemId:number}) {
  const image=useItemIllustrations([itemId]).get(itemId);
  return image && !image.ref ? <>
    <Picture image={image} size={224} className="h-56 w-56 max-w-full object-contain"/>
    <p>This picture comes with Serrian Tide. Upload one to use your own instead.</p>
  </> : null;
}

export function CatalogItemIllustration({itemId}:{itemId:number}) {
  const images=useItemIllustrations([itemId]);
  return <ItemIllustrationImage image={images.get(itemId)}/>;
}
