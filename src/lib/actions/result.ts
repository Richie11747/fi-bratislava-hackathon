import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";

/**
 * Shared shape for every server action used with <ActionForm>.
 * Actions run their body through runAction(), which turns known failures into friendly messages.
 */
export type ActionState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
};

export const initialActionState: ActionState = {};

/** Throw this for expected, user-facing failures ("team is full"...). */
export class ActionError extends Error {}

export const success = (message?: string): ActionState => ({ ok: true, message });

function pgCode(err: unknown): string | undefined {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code ?? e?.cause?.code;
}

export async function runAction(fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (err) {
    unstable_rethrow(err); // let redirect()/notFound() through
    if (err instanceof ActionError) return { ok: false, message: err.message };
    if (err instanceof ZodError) {
      const errors: Record<string, string> = {};
      for (const issue of err.issues) {
        const key = String(issue.path[0] ?? "form");
        errors[key] ??= issue.message;
      }
      return { ok: false, message: "Skontroluj zvýraznené polia.", errors };
    }
    if (pgCode(err) === "23505") return { ok: false, message: "Taký záznam už existuje." };
    console.error("[action failed]", err);
    return { ok: false, message: "Niečo sa pokazilo. Skús to prosím znova." };
  }
}
