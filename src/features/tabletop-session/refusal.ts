/** A reason that whoever pressed the button may read. Any other error only tells them that it didn't work. */
export class Refusal extends Error {}
export function ensure(ok:unknown, reason="This selection has changed or is unavailable. Refresh and choose again."): asserts ok {
  if (!ok) throw new Refusal(reason);
}
/** What a rule or another service refuses, in its own words. Anything else is a fault of the site, and is thrown on. */
export function refused(error:unknown){
  if(!(error instanceof Error)||"query" in error||"code" in error||"issues" in error||error instanceof TypeError||error instanceof RangeError)throw error;
  return error.message;
}
/** What someone reads when it didn't work. A fault of the site is for the server's log, not for them. */
export function told(error:unknown,otherwise:string){
  if(error instanceof Refusal)return error.message;
  console.error(error);
  return otherwise;
}
/** Runs what other services do, and passes on what they refuse in their own words. At the table this is for the G.O.D.,
 * who sees everything. A reason could show a Player what is hidden. */
export async function inWords<T>(work:()=>Promise<T>){
  try{return await work();}
  catch(error){
    if(error instanceof Refusal)throw error;
    throw new Refusal(refused(error));
  }
}
