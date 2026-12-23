import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { confirmLinkSchema } from "@/lib/validations/auth";
import { confirmEmailLink } from "../../login/actions";

export const metadata: Metadata = { title: "Prihlásenie", robots: { index: false }, referrer: "no-referrer" };

/** Where the button in the sign-in e-mail leads: one more click, so a mail scanner can't use the link up. */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const link = confirmLinkSchema.safeParse(await searchParams);
  if (!link.success) redirect("/login?error=link");

  return (
    <section className="mx-auto my-10 flex w-full max-w-md flex-col gap-5 rounded-2xl border border-border bg-card p-7">
      <h1 className="type-display text-h2">Ešte jeden klik</h1>
      <p className="text-muted-foreground">Potvrď, že sa chceš prihlásiť v tomto prehliadači.</p>
      <form action={confirmEmailLink}>
        <input type="hidden" name="token_hash" value={link.data.token_hash} />
        <input type="hidden" name="next" value={link.data.next ?? ""} />
        <Button type="submit" size="lg" className="w-full">
          Prihlásiť sa
        </Button>
      </form>
    </section>
  );
}
