import "server-only";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { Refused } from "./authority/access";

export type ActionResult = { ok: boolean; message: string; id?: string };

/** Run a change for a form. People see messages written for them, never internal errors. */
export async function act(work: () => Promise<string | { message: string; id?: string }>, ...paths: string[]): Promise<ActionResult> {
  try {
    const result = await work();
    for (const path of paths) revalidatePath(path, path.includes("[") ? "page" : undefined);
    return { ok: true, ...(typeof result === "string" ? { message: result } : result) };
  } catch (error) {
    if (error instanceof Refused) return { ok: false, message: error.message };
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? "Check the details and try again." };
    // redirect() and notFound() work by throwing.
    if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_")) throw error;
    console.error(error);
    return { ok: false, message: "Something went wrong. Nothing was changed. Try again." };
  }
}
export const text = (form: FormData, name: string, limit = 2000) => String(form.get(name) ?? "").trim().slice(0, limit);
