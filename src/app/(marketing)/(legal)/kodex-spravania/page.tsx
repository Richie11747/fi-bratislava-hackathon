import type { Metadata } from "next";
import { ContactEmail, Fact, LegalDoc } from "@/components/legal/legal-doc";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Kódex správania",
  description: "Čo na hackathone neakceptujeme a ako to nahlásiť.",
};

export default function ConductPage() {
  return (
    <LegalDoc
      title="Kódex správania"
      lead="Hackathon je miesto, kde sa má každý cítiť vítaný bez ohľadu na pohlavie, vek, pôvod, náboženstvo, sexuálnu orientáciu, zdravotné postihnutie alebo skúsenosti."
      sections={[
        {
          id: "neakceptujeme",
          title: "Čo neakceptujeme",
          body: (
            <ul>
              <li>obťažovanie, urážky, vyhrážky a diskriminačné vtipy, verejne aj v súkromných správach,</li>
              <li>sexuálny alebo násilný obsah, spam a nevyžiadanú reklamu,</li>
              <li>zverejňovanie cudzích osobných údajov alebo záznamov bez súhlasu,</li>
              <li>kopírovanie cudzej práce, podvádzanie pri hodnotení,</li>
              <li>útoky na infraštruktúru hackathonu alebo iných tímov.</li>
            </ul>
          ),
        },
        {
          id: "nahlasenie",
          title: "Ako porušenie nahlásiť",
          body: (
            <p>
              Napíš organizátorom na <ContactEmail /> alebo súkromnou správou na {LEGAL.chatTool}:{" "}
              <Fact value={LEGAL.conductContact} missing="meno alebo rola" />. Nahlásenia riešime dôverne.
            </p>
          ),
        },
        {
          id: "nasledky",
          title: "Čo nasleduje",
          body: (
            <p>
              Organizátor môže podľa závažnosti uplatniť upozornenie, dočasné stlmenie, vylúčenie z komunikačných
              kanálov alebo diskvalifikáciu celého tímu.
            </p>
          ),
        },
      ]}
    />
  );
}
