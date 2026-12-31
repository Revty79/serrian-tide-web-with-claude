export const ASSET_LIMITS={fileBytes:8*1024*1024,pixels:16*1024*1024,edge:8192} as const;
export type AssetMetadata={
 purpose:"reference"|"symbol";name:string;description:string;category:string;tags:string[];
 genres:("fantasy"|"historical"|"modern"|"science-fiction"|"general")[];
 scales:("world"|"regional"|"town"|"building"|"interior"|"underground"|"craft"|"deck")[];
 source:string;license:string;attribution:string;
};
/** One stored file of an artwork version: the original upload or a prepared size. */
export type AssetObject={sha256:string;bytes:number;type:"original"|"128"|"768"|"1536"|"pixel"};
