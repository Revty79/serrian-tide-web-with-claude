const scenes: Record<string, string> = { primary: "worlds", secondary: "world-golden", info: "world-stars", muted: "world-ruins" };

/** The moving picture of a World's cover style: Verdant orbit, Golden horizon, Distant stars or Quiet ruins. */
export const worldScene = (tone: string) => scenes[tone] ?? scenes.primary;
