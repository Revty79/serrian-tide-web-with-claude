"use server";

import { requireSession } from "@/lib/server-access";
import { ChatError } from "@/features/chat/chat";
import { Refusal } from "./authority";
import { executeCommand } from "./service";
import { envelope, type Result } from "./commands";
import { respite, type Respite } from "./respite";
import { db } from "@/db";

/** Who is here, what they lost, and what can be handed out. For the G.O.D. */
export async function gatherRespite(input:unknown):Promise<Respite|{error:string}>{
  const {user}=await requireSession();
  const scope=envelope.pick({campaign:true,session:true,scene:true}).safeParse(input);
  if(!scope.success)return {error:"Choose an active Scene first."};
  try { return await db.transaction(tx=>respite(tx,{user:user.id,...scope.data}),{isolationLevel:"repeatable read",accessMode:"read only"}); }
  catch(error) {
    if(error instanceof Refusal)return {error:error.message};
    throw error;
  }
}

export async function actAtTable(input:unknown,file?:File):Promise<Result & {error?:boolean}>{
  const {user}=await requireSession();
  try { return await executeCommand(user.id,input,file); }
  catch(error) {
    const safe=error instanceof Refusal || error instanceof ChatError || (error instanceof Error &&
      /^(This Campaign already|This award correction|Choose a positive adjustment|An award would|Every award recipient|New catalog selections|An award recipient)/.test(error.message));
    return {error:true,message:safe?error.message:"That change could not be saved. Refresh the table and check your access and selection."};
  }
}
