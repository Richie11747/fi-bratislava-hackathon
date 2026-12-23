import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { enabledProviders } from "@/lib/auth/providers";
import { getSessionUser } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/roles";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { LoginForm } from "./login-form";
import { DemoLogin } from "./demo-login";

export const metadata: Metadata = { title: "Prihlásenie" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  if (await getSessionUser()) redirect(safeNextPath(next));
  const demo = isDemoMode();
  const providers = await enabledProviders();

  return (
    <div className="grid gap-12 py-6 lg:grid-cols-[minmax(0,1fr)_440px] lg:items-center">
      <div className="flex flex-col gap-5">
        <h1 className="type-display text-[clamp(2.75rem,6vw,4.5rem)] leading-[0.92]">
          Vstúp do
          <br />
          hackathonu.
        </h1>
        <p className="max-w-md text-lg text-muted-foreground">
          Registrácia, tím, odovzdanie aj výsledky na jednom mieste. Účasť je zadarmo.
        </p>
      </div>
      <section className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-7">
        <div className="flex flex-col gap-1.5">
          <h2 className="type-display text-h3">Prihlás sa alebo si vytvor účet</h2>
          <p className="text-muted-foreground">
            {demo ? "Ukážkové účty, bez hesla." : "Bez hesla. Ak účet ešte nemáš, vytvorí sa sám."}
          </p>
        </div>
        {!demo && !isSupabaseConfigured() && (
          <p className="rounded-xl border border-warning/50 px-4 py-3 text-sm font-semibold">
            Supabase nie je nakonfigurovaný: doplň kľúče do .env.local (pozri README).
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {error === "link"
              ? "Odkaz už neplatí alebo bol použitý. Pošli si nový."
              : "Prihlásenie sa nepodarilo. Skús to prosím znova."}
          </p>
        )}
        {demo ? <DemoLogin next={next} /> : <LoginForm next={next} providers={providers} />}
        <p className="text-[13px] text-muted-foreground">
          Prihlásením prijímaš{" "}
          <Link href="/podmienky-pouzivania" className="underline underline-offset-4 hover:text-foreground">
            podmienky používania
          </Link>
          . Čo robíme s tvojimi údajmi, vysvetľuje{" "}
          <Link href="/ochrana-udajov" className="underline underline-offset-4 hover:text-foreground">
            ochrana údajov
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
