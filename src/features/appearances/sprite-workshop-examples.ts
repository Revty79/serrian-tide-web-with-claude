export const spriteWorkshopGuides = "/sprites/workshop";

/** Ready packages to look at, and to practice an import with. They are made from the artwork that comes with the site. */
export const spriteWorkshopExamples = [
  ["body-foundations", "Body foundations", "A man and a woman of the Human shape"],
  ["hairstyles", "Hairstyles", "Short hair for the Human man, in gray so that it takes any hair color"],
  ["facial-hair", "Facial hair", "A short beard for the Human man, in gray so that it takes any hair color"],
  ["clothing", "Clothing", "A tunic for the Human man, in gray so that it takes any cloth color"],
  ["accessories", "Hats and accessories", "A hat for the Human woman that hides the hair"],
  ["equipment", "Worn gear", "A steel helmet for the Human man that shows while it is worn"],
  ["creature", "Creature sprites", "A Wolf that walks in four directions"],
  ["npc-preset", "NPC presets", "A Bandit with a complete appearance"],
  ["alternate-form", "Alternate forms", "A Fox Form with its own four-legged walk"],
] as const;
export const spriteExamplePath = (key: string) => `/api/artwork/examples?name=${key}`;
