export const ATTRIBUTE_QUINTESSENCE_COST = 5;
/** Each point past someone's maximum costs double, at any time and without an end. */
export const ATTRIBUTE_PAST_MAXIMUM_QUINTESSENCE_COST = 10;
export const FATE_POINT_QUINTESSENCE_COST = 10;
export const EXPERIENCE_PER_QUINTESSENCE = 10;
export const HP_MULTIPLIER_QUINTESSENCE_COST = 25;
export const HP_MULTIPLIER_STEP = 0.25;
export const BASE_MOVEMENT_QUINTESSENCE_COST = 25;
export const BASE_MOVEMENT_STEP = 0.25;
export const BASE_MAGIC_QUINTESSENCE_COST = 25;
export const BASE_MAGIC_STEP = 0.25;

export type CharacterQuintessencePurchaseType =
  | "attribute"
  | "fatePoints"
  | "experience"
  | "hpMultiplier"
  | "baseMovement"
  | "baseMagic";

export type CharacterQuintessenceLedger = {
  quintessence: number;
  totalQuintessence: number;
  experience: number;
  totalExperience: number;
};

export function getQuintessenceCost(
  purchaseType: CharacterQuintessencePurchaseType,
  quantity: number,
  /** How many of these Attribute points go past the maximum. */
  pastMaximum = 0,
): number {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return Number.POSITIVE_INFINITY;
  }

  if (purchaseType === "attribute") {
    return (quantity - pastMaximum) * ATTRIBUTE_QUINTESSENCE_COST
      + pastMaximum * ATTRIBUTE_PAST_MAXIMUM_QUINTESSENCE_COST;
  }

  if (purchaseType === "fatePoints") {
    return quantity * FATE_POINT_QUINTESSENCE_COST;
  }

  if (purchaseType === "hpMultiplier") {
    return quantity * HP_MULTIPLIER_QUINTESSENCE_COST;
  }

  if (purchaseType === "baseMovement") {
    return quantity * BASE_MOVEMENT_QUINTESSENCE_COST;
  }

  if (purchaseType === "baseMagic") {
    return quantity * BASE_MAGIC_QUINTESSENCE_COST;
  }

  return quantity;
}

export function getHpMultiplierStepsAfterPurchase(
  currentSteps: number,
  quantity: number,
): number {
  if (!Number.isInteger(currentSteps) || currentSteps < 0) {
    throw new Error("Saved HP multiplier steps must be a whole number zero or greater.");
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error("HP multiplier increase must be a positive whole number.");
  }
  return currentSteps + quantity;
}

function getStepsAfterPurchase(
  currentSteps: number,
  quantity: number,
  savedLabel: string,
  purchaseLabel: string,
): number {
  if (!Number.isInteger(currentSteps) || currentSteps < 0) {
    throw new Error(`Saved ${savedLabel} steps must be a whole number zero or greater.`);
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error(`${purchaseLabel} increase must be a positive whole number.`);
  }
  return currentSteps + quantity;
}

export function getBaseMovementStepsAfterPurchase(
  currentSteps: number,
  quantity: number,
): number {
  return getStepsAfterPurchase(currentSteps, quantity, "Base Movement", "Base Movement");
}

export function getBaseMagicStepsAfterPurchase(
  currentSteps: number,
  quantity: number,
): number {
  return getStepsAfterPurchase(currentSteps, quantity, "Base Magic", "Base Magic");
}

export function getExperienceFromQuintessence(quantity: number): number {
  return Number.isInteger(quantity) && quantity > 0
    ? quantity * EXPERIENCE_PER_QUINTESSENCE
    : 0;
}

type AttributeRoom = { currentAttributeValue: number; /** Theirs, not always the Race's. Null when nobody set one. */ maximum: number | null };

/** The whole points that fit below the maximum. */
function pointsBelowMaximum({ currentAttributeValue, maximum }: AttributeRoom): number {
  return maximum === null ? Infinity : Math.max(0, Math.floor(maximum - currentAttributeValue + 0.000_001));
}

/** How many points of an increase go past the maximum and cost double. */
export function getAttributePointsPastMaximum(input: AttributeRoom & { quantity: number }): number {
  return Math.max(0, input.quantity - pointsBelowMaximum(input));
}

/** The most points that this Quintessence buys. */
export function getMaximumQuintessenceAttributeIncrease(input: AttributeRoom & { quintessence: number }): number {
  const affordable = Math.max(0, Math.floor(input.quintessence / ATTRIBUTE_QUINTESSENCE_COST)), below = pointsBelowMaximum(input);
  return affordable <= below ? affordable
    : below + Math.floor((input.quintessence - below * ATTRIBUTE_QUINTESSENCE_COST) / ATTRIBUTE_PAST_MAXIMUM_QUINTESSENCE_COST);
}

export function getQuintessenceSpendingLedger(input: {
  purchaseType: CharacterQuintessencePurchaseType;
  quantity: number;
  pastMaximum?: number;
  quintessence: number;
  totalQuintessence: number;
  experience: number;
  totalExperience: number;
}): CharacterQuintessenceLedger {
  const cost = getQuintessenceCost(input.purchaseType, input.quantity, input.pastMaximum);
  if (cost > input.quintessence) {
    throw new Error(
      `This purchase costs ${cost} Quintessence, but only ${input.quintessence} is available.`,
    );
  }
  return {
    quintessence: input.quintessence - cost,
    totalQuintessence: input.totalQuintessence + cost,
    experience:
      input.purchaseType === "experience"
        ? input.experience + getExperienceFromQuintessence(input.quantity)
        : input.experience,
    totalExperience: input.totalExperience,
  };
}
