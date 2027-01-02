"use client";
import { useLive } from "./connection";

/** Who can't act, or lost the use of a limb, while nobody fights. A Player only reads about their own Character. */
export function Fallen({mine}:{mine:boolean}){
  const fallen=useLive()?.fallen;
  if(!fallen?.length)return null;
  // After a large fight that can be many people, so the G.O.D. gets one line.
  return <div className="ct-glass ct-fallen" role="status">{mine?fallen.map(p=><p key={p.id}><b>{p.name}</b> · {p.reason}
    {p.state!=="limb"&&" You can still talk. The G.O.D. says what happens next."}</p>):
    <p>{fallen.map((p,i)=><span key={p.id}>{i>0&&", "}<b>{p.name}</b> · {p.state==="limb"?p.reason:p.state}</span>)}</p>}</div>;
}
