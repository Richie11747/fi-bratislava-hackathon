import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEMO_PERSONAS } from "@/lib/demo/seed";
import { demoSignIn } from "./demo-actions";

/** Sign-in for demo mode: pick a prepared person or make up a new participant. */
export function DemoLogin({ next }: { next?: string }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="rounded-xl border border-warning/50 px-4 py-3 text-sm font-semibold">
        Demo režim: ukážkové dáta v lokálnej databáze. Vyber si, za koho sa chceš pozrieť.
      </p>
      <ul className="flex flex-col gap-2.5">
        {DEMO_PERSONAS.map((p) => (
          <li key={p.id}>
            <form action={demoSignIn}>
              <input type="hidden" name="personaId" value={p.id} />
              <input type="hidden" name="next" value={next ?? ""} />
              <button
                type="submit"
                className="flex w-full flex-col items-start gap-0.5 rounded-xl border border-input px-4 py-3 text-left transition-colors hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-foreground"
              >
                <span className="font-semibold">
                  {p.name} <span className="ml-1 type-label opacity-70">{p.role}</span>
                </span>
                <span className="text-sm opacity-80">{p.hint}</span>
              </button>
            </form>
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
        <span className="h-px flex-1 bg-border" /> alebo nový účet <span className="h-px flex-1 bg-border" />
      </div>

      <form action={demoSignIn} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next ?? ""} />
        <Label htmlFor="demo-name">Meno</Label>
        <Input id="demo-name" name="name" autoComplete="name" placeholder="Meno Priezvisko" />
        <Label htmlFor="demo-email">E-mail</Label>
        <Input id="demo-email" name="email" type="email" required autoComplete="email" placeholder="meno@email.sk" />
        <Button type="submit">Pokračovať</Button>
      </form>
    </div>
  );
}
