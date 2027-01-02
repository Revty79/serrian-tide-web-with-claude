"use server";

import { revalidatePath } from "next/cache";
import { adjustOwnerInventory, getOwnerGrantItems, setOwnedDurability, type OwnerInventoryCommand } from "@/features/items/owner-inventory-service";

export async function getOwnerGrantItemsAction(characterId: number) {
  return getOwnerGrantItems(characterId);
}

export async function setOwnedDurabilityAction(change: Parameters<typeof setOwnedDurability>[0]) {
  await setOwnedDurability(change);
  revalidatePath(`/realms/characters/${change.characterId}`);
  revalidatePath(`/heavens/characters/${change.characterId}`);
  revalidatePath(`/heavens/npcs/${change.characterId}`);
}

export async function adjustOwnerInventoryAction(command: OwnerInventoryCommand) {
  await adjustOwnerInventory(command);
  revalidatePath(`/realms/characters/${command.characterId}`);
  revalidatePath(`/heavens/characters/${command.characterId}`);
}
