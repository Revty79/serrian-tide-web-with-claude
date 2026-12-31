import {worldRequest} from "@/features/worlds/http";
import {artworkPreviewImage,artworkCollectionImage} from "@/features/worlds/artwork-library-service";
import {pixelImageResponse} from "@/features/worlds/artwork-http";
import {spriteReference} from "@/features/appearances/sprite-appearance";
import {spriteDye} from "@/features/appearances/sprite-dyes";
import {librarySpriteImage} from "@/features/appearances/sprite-library-service";
import {z} from "zod";
export const dynamic="force-dynamic";
export async function GET(request:Request){return worldRequest(request,false,async userId=>{
  const q=new URL(request.url).searchParams,asset=z.uuid().parse(q.get("asset"));
  if(q.has("preview"))return pixelImageResponse(await artworkPreviewImage(userId,z.uuid().parse(q.get("preview")),asset));
  const version=z.number().int().positive().parse(Number(q.get("version")));
  if(q.has("dye")||q.has("small")){
    const ref=spriteReference.parse({collectionId:q.get("collection"),collectionVersion:Number(q.get("collectionVersion")),assetId:asset,assetVersion:version});
    return pixelImageResponse(await librarySpriteImage(userId,ref,{dye:spriteDye.optional().parse(q.get("dye")??undefined),small:q.has("small")}));
  }
  return pixelImageResponse(await artworkCollectionImage(userId,z.uuid().parse(q.get("collection")),q.has("collectionVersion")?Number(q.get("collectionVersion")):undefined,asset,version));
});}
