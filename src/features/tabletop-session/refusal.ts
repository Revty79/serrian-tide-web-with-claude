/** A reason that whoever pressed the button may read. Any other error only tells them that it didn't work. */
export class Refusal extends Error {}
export function ensure(ok:unknown, reason="This selection has changed or is unavailable. Refresh and choose again."): asserts ok {
  if (!ok) throw new Refusal(reason);
}
/** What a rule or another service refuses, in its own words. Anything else is a fault of the site, and is thrown on. */
export function refused(error:unknown){
  if(!(error instanceof Error)||"query" in error||"code" in error||error instanceof TypeError||error instanceof RangeError)throw error;
  return error.message;
}
/** Runs what other services do, and passes on what they refuse in their own words. */
export async function inWords<T>(work:()=>Promise<T>){
  try{return await work();}
  catch(error){
    if(error instanceof Refusal)throw error;
    throw new Refusal(refused(error));
  }
}
