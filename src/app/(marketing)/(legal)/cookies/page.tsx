import type { Metadata } from "next";
import { LegalDoc, LegalTable } from "@/components/legal/legal-doc";

export const metadata: Metadata = {
  title: "Cookies",
  description: "Používame len nevyhnutné cookies na prihlásenie.",
};

/**
 * Only strictly necessary storage, so no consent banner is needed (§ 109 ods. 8 zákona č. 452/2021 Z. z.).
 * Adding analytics or marketing scripts changes that: they need a consent banner before they load.
 */
export default function CookiesPage() {
  return (
    <LegalDoc
      title="Cookies"
      lead="Používame len to, bez čoho by web nefungoval. Žiadna analytika, žiadna reklama, preto ani žiadna lišta."
      sections={[
        {
          id: "zoznam",
          title: "Čo ukladáme",
          body: (
            <LegalTable
              label="Zoznam cookies"
              head={["Názov", "Poskytovateľ", "Účel", "Doba uloženia"]}
              rows={[
                ["sb-…-auth-token", "tento web (Supabase)", "drží ťa prihláseného", "do odhlásenia, najdlhšie 400 dní"],
                [
                  "sb-…-code-verifier",
                  "tento web (Supabase)",
                  "bezpečné dokončenie prihlásenia",
                  "do dokončenia prihlásenia",
                ],
                [
                  "present:…, board:…",
                  "tento web (sessionStorage)",
                  "šípky, kto sa v poradí posunul",
                  "do zatvorenia karty",
                ],
                ["Turnstile", "Cloudflare", "ochrana prihlásenia pred robotmi", "podľa Cloudflare"],
              ]}
            />
          ),
        },
        {
          id: "suhlas",
          title: "Prečo nepýtame súhlas",
          body: (
            <p>
              Na nevyhnutné cookies sa podľa § 109 ods. 8 zákona č. 452/2021 Z. z. o elektronických komunikáciách súhlas
              nevyžaduje. Keby sme pridali analytiku alebo reklamu, najprv sa ťa opýtame. Písma máme na vlastnom serveri
              a na videá tímov len odkazujeme.
            </p>
          ),
        },
        {
          id: "vymazanie",
          title: "Ako ich vymazať",
          body: (
            <p>
              Odhlásením alebo v nastaveniach prehliadača. Bez nich sa nedá prihlásiť, verejné stránky fungujú ďalej.
            </p>
          ),
        },
      ]}
    />
  );
}
