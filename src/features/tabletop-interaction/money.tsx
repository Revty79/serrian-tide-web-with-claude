import {getCampaignMoneyBreakdown,getCanonicalCreditsFromHoldings} from "@/features/characters/currency-rules";
import type {Coinage} from "./market";

const coinsOf=({coins}:Coinage)=>(coins.length?[...coins].sort((a,b)=>b.creditsPerUnit-a.creditsPerUnit):[{id:0,name:"Credits",creditsPerUnit:1,sortOrder:0}])
  .map(coin=>({campaignId:0,description:"",...coin}));
/** An amount of money in the Campaign's own coins. */
export function Coins({money,initial}:{money:Coinage;initial?:number}){
  const {entries,leftover}=getCampaignMoneyBreakdown(initial??0,money.system,coinsOf(money));
  return <><div className="tt-coins">{coinsOf(money).map(coin=><label className="st-field" key={coin.id}>{coin.name}
    <input className="st-control" type="number" name={"coin-"+coin.id} min={0} max={1000000} step={money.coins.length?1:"any"} placeholder="0"
      defaultValue={entries.find(e=>e.id===coin.id)?.quantity||undefined}/></label>)}</div>{leftover&&<small>{leftover.label} can’t be paid in coins.</small>}</>;
}
/** What was entered there, in credits. */
export function entered(form:FormData,money:Coinage){
  const coins=coinsOf(money);
  return getCanonicalCreditsFromHoldings(coins,coins.map(({id})=>({currencyId:id,quantity:Number(form.get("coin-"+id)||0)})));
}
