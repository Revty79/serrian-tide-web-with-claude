import type { RaceSpriteFoundation } from "./sprite-appearance";

/** Races of the same build share one body shape, so clothes, hair and gear are
 * drawn once for each build. Ears, tusks, wings, scales and skin stay with the
 * Race. The owner agreed to these five on December 31, 2026. */
const sharedBuilds: Readonly<Record<string, readonly string[]>> = {
  "standard-build": ["humanoid", "elflike", "half-elven", "winged-elf"],
  "broad-build": ["orcish", "half-orcish"],
  "stocky-build": ["stocky"],
  "small-build": ["gnome", "goblin", "smallfolk"],
  "draconic-build": ["draconic"],
};

export function usualBuild(bodyFamily: string) {
  return Object.keys(sharedBuilds).find(build => sharedBuilds[build].includes(bodyFamily));
}

/** The body families a Race can use: its own, and the build it shares. */
export function raceBodyFamilies({ bodyFamily, build }: Pick<RaceSpriteFoundation, "bodyFamily" | "build">) {
  const shared = build === undefined ? usualBuild(bodyFamily) : build;
  return shared ? [bodyFamily, shared] : [bodyFamily];
}
