import { ActionForm, Field } from "@/components/features/action-form";
import { Input } from "@/components/ui/input";
import { deleteAccount } from "@/lib/actions/account";

/** Profile section: download everything we store about you, or delete the account (GDPR art. 15, 17, 20). */
export function AccountData() {
  return (
    <section aria-labelledby="moje-data" className="flex flex-col gap-6 border-t border-border pt-8">
      <div className="flex flex-col gap-2">
        <h2 id="moje-data" className="type-display text-h3">
          Moje dáta
        </h2>
        <p className="text-muted-foreground">
          Stiahni si všetko, čo o tebe platforma ukladá: profil, registrácie, tímy, projekty a žiadosti.
        </p>
        <a href="/profile/export" download className="self-start link-underline font-semibold">
          Stiahnuť moje dáta (JSON)
        </a>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-destructive p-5">
        <h3 className="font-semibold">Zmazať účet</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Zmaže profil, registrácie a členstvá v tímoch. Ak tím vedieš, vedenie prejde na ďalšieho člena; tím, v ktorom
          okrem teba nikto nie je, sa zmaže aj s projektom. Počas prebiehajúceho hackathonu to nejde. Akcia je nevratná.
        </p>
        <ActionForm
          action={deleteAccount}
          submitLabel="Natrvalo zmazať účet"
          variant="destructive"
          confirm="Naozaj natrvalo zmazať účet? Toto sa nedá vrátiť."
        >
          <Field label="Pre potvrdenie napíš ZMAZAŤ" name="confirm">
            <Input id="confirm" name="confirm" autoComplete="off" className="max-w-xs" />
          </Field>
        </ActionForm>
      </div>
    </section>
  );
}
