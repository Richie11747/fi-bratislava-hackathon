"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Turnstile } from "@/components/features/turnstile";
import { sendMagicLink, signInWithProvider, verifyEmailCode, type LoginState } from "./actions";

const initial: LoginState = { status: "idle" };
const PROVIDER_LABEL = { github: "GitHub", google: "Google" } as const;

function Message({ state }: { state: LoginState }) {
  if (!state.message) return null;
  return (
    <p role="status" className={state.status === "error" ? "text-sm text-destructive" : "text-sm text-success"}>
      {state.message}
    </p>
  );
}

export function LoginForm({ next, providers }: { next?: string; providers: (keyof typeof PROVIDER_LABEL)[] }) {
  const [state, formAction, pending] = useActionState(sendMagicLink, initial);
  const [codeState, codeAction, codePending] = useActionState(verifyEmailCode, initial);

  return (
    <div className="flex flex-col gap-6">
      {providers.length > 0 && (
        <>
          <div className="flex gap-3">
            {providers.map((provider) => (
              <form key={provider} action={signInWithProvider} className="flex-1">
                <input type="hidden" name="provider" value={provider} />
                <input type="hidden" name="next" value={next ?? ""} />
                <Button type="submit" variant="outline" className="w-full">
                  {PROVIDER_LABEL[provider]}
                </Button>
              </form>
            ))}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
            <span className="h-px flex-1 bg-border" /> alebo e-mail <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next ?? ""} />
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="meno@email.sk"
          defaultValue={state.codeFor}
          key={state.codeFor}
        />
        <Turnstile resetKey={state} />
        <Button type="submit" disabled={pending} variant={state.codeFor ? "outline" : "default"}>
          {pending ? "Odosielam…" : state.codeFor ? "Poslať znova" : "Pokračovať e-mailom"}
        </Button>
        <Message state={state} />
      </form>

      {state.codeFor && (
        <form action={codeAction} className="flex flex-col gap-3 border-t border-border pt-6">
          <input type="hidden" name="next" value={next ?? ""} />
          <input type="hidden" name="email" value={state.codeFor} />
          <Label htmlFor="code">Kód z e-mailu</Label>
          <Input
            id="code"
            name="code"
            required
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={14}
            className="tabular-nums"
          />
          <Button type="submit" disabled={codePending}>
            {codePending ? "Overujem…" : "Prihlásiť sa"}
          </Button>
          <Message state={codeState} />
        </form>
      )}
    </div>
  );
}
