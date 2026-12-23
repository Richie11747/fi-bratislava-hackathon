import { ActionForm } from "@/components/features/action-form";
import { Checkbox } from "@/components/ui/native-select";
import { updateConsents } from "@/lib/actions/registration";
import { CONSENTS, offeredConsents, type ConsentTimes } from "@/lib/consents";
import { listMyConsents } from "@/lib/db/queries/hackathons";

/** The voluntary checkboxes. Nothing is pre-ticked unless the person already gave the consent. */
export function ConsentFields({ given }: { given?: ConsentTimes }) {
  return offeredConsents().map((key) => (
    <Checkbox key={key} name={key} label={CONSENTS[key].text} defaultChecked={Boolean(given?.[CONSENTS[key].column])} />
  ));
}

/** Profile section: change or withdraw the consents, as easily as they were given (GDPR art. 7(3)). */
export async function MyConsents({ userId }: { userId: string }) {
  const registrations = await listMyConsents(userId);
  if (registrations.length === 0) return null;
  return (
    <section aria-labelledby="suhlasy" className="flex flex-col gap-6 border-t border-border pt-8">
      <div className="flex flex-col gap-2">
        <h2 id="suhlasy" className="type-display text-h3">
          Súhlasy
        </h2>
        <p className="text-muted-foreground">
          Sú dobrovoľné. Odškrtnutím a uložením súhlas odvoláš, účasť to neovplyvní.
        </p>
      </div>
      {registrations.map((r) => (
        <ActionForm key={r.id} action={updateConsents} submitLabel="Uložiť súhlasy" variant="outline">
          <input type="hidden" name="registrationId" value={r.id} />
          <fieldset className="flex flex-col gap-4">
            <legend className="mb-4 font-semibold">{r.hackathon}</legend>
            <ConsentFields given={r} />
          </fieldset>
        </ActionForm>
      ))}
    </section>
  );
}
