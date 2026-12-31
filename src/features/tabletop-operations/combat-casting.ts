import type {PractitionerLevel} from "@/features/spell-construction/models/rules";
import type {PercentileTargetModifier} from "./percentile-resolution";

const masters:readonly PractitionerLevel[]=["Master","High Master","Grand Master"];
/**
 * What someone may do when they are attacked while they cast (rulings 23-27).
 * Before Master, only a Combat Casting success allows a defense that keeps the Spell going.
 * From Master on they can always defend, and a success adds the whole percentage to the defense.
 */
export function defendWhileCasting(level:PractitionerLevel|null,percentage:number|null,result?:"success"|"failure"){
  const master=level!==null&&masters.includes(level),won=percentage!==null&&result==="success";
  const bonus:PercentileTargetModifier[]=master&&won?[{kind:"bonus",label:"Combat Casting",magnitude:percentage}]:[];
  return {canRoll:percentage!==null&&result===undefined,canDefend:master||won,bonus};
}
