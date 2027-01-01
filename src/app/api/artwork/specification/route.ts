import {z} from "zod";
import {ARTWORK_PACKAGE_SPEC,artworkPackage} from "@/features/map-rendering/artwork-package";
import {spriteExamplePath,spriteWorkshopExamples,spriteWorkshopGuides} from "@/features/appearances/sprite-workshop-examples";
export async function GET(){return Response.json({...ARTWORK_PACKAGE_SPEC,schema:z.toJSONSchema(artworkPackage),example:"/atlas-v2/packages/serrian-starter-v2.zip",spriteGuide:`${spriteWorkshopGuides}/sprite-authoring-guide.md`,spriteExamples:spriteWorkshopExamples.map(([key,label,description])=>({label,description,path:spriteExamplePath(key)}))},{headers:{"Content-Disposition":"attachment; filename=serrian-artwork-specification.json","X-Content-Type-Options":"nosniff"}});}
