/** What the rules know about a body part by its name. Never guess from an ID. */

/** Head rules. "A separately defined Neck follows Head rules" and "Cephalothorax follows Head rules". */
export function isVitalName(name: string): boolean {
  const names = name.split(/\s*(?:,|\/|&|\band\b)\s*/i).filter(Boolean);
  return names.length > 0 && names.every((entry) => /^(?:head|neck|cephalothorax)$/i.test(entry.trim()));
}

/** Parts that can no longer be used at 0 Health, while the rest of the body goes on. */
export function isLimbName(name: string): boolean {
  return /\b(?:arms?|legs?|forelegs?|hindlegs?|forelimbs?|hindlimbs?|wings?|tentacles?|limbs?|tails?|claws?|foot|feet|fins?)\b/i.test(name);
}

/** Notes the libraries put on nearly every hit location. They describe the
 * ordinary rules, so they don't replace them. */
const ORDINARY_NOTES = [
  /^use the existing injury and body-part rules for this pool\.?$/i,
  /^a disabled (?:arm|leg|foreleg|hindleg) may (?:impair movement|prevent two-handed actions)\.?$/i,
  /^severe head injuries may impair senses or consciousness\.?$/i,
  /^g\.o\.d\. adjudicates exceptional consequences\.?$/i,
];

/** A location with an effect of its own, such as a head that grows back, is left to the G.O.D. */
export function needsOwnRuling(note: unknown): boolean {
  const text = typeof note === "string" ? note.trim() : "";
  return text !== "" && !ORDINARY_NOTES.some((ordinary) => ordinary.test(text));
}
