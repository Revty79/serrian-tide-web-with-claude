/** The moment a delayed Spell goes off: a Round, and a point of Initiative in it. Without a point, as that Round begins. */
export type Delay={round:number;at?:number};
type Now={roundNumber:number;timelineInitiative:number};

/** Initiative counts down, so a higher point of the same Round is behind them. */
export const reached=({round,at}:Delay,{roundNumber,timelineInitiative}:Now)=>round<roundNumber||round===roundNumber&&(at===undefined||at>=timelineInitiative);
export const describeDelay=({round,at}:Delay,now:number)=>at===undefined?"as Round "+round+" begins":(round===now?"this Round":"in Round "+round)+", at Initiative "+at;
