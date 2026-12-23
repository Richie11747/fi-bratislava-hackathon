import type { Metadata } from "next";
import { Countdown } from "@/components/features/countdown";
import { DawnCountdown } from "@/components/features/dawn-countdown";
import { Arrow, Check, EmptyState, SectionTitle, StatusBadge } from "@/components/features/hackathon-bits";
import { SiteShell } from "@/components/layout/site-shell";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox, NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export const metadata: Metadata = { title: "Design system", robots: { index: false, follow: false } };

const SWATCHES = [
  ["spark", "bg-spark"],
  ["ember", "bg-ember"],
  ["ink", "bg-ink"],
  ["paper", "bg-paper"],
  ["panel", "bg-panel"],
  ["panel-line", "bg-panel-line"],
  ["panel-muted", "bg-panel-muted"],
  ["spark-soft", "bg-spark-soft"],
  ["background", "bg-background"],
  ["card", "bg-card"],
  ["muted", "bg-muted"],
  ["border", "bg-border"],
  ["input", "bg-input"],
  ["destructive", "bg-destructive"],
  ["success", "bg-success"],
  ["warning", "bg-warning"],
] as const;

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-5">
      <h2 className="type-label text-muted-foreground border-border border-b pb-3">{title}</h2>
      {children}
    </section>
  );
}

/** Internal reference of every component and state (not linked, not indexed). */
export default function DesignPage() {
  // eslint-disable-next-line react-hooks/purity -- server-rendered per request: sample dates relative to now are the point
  const now = Date.now();
  const in3Days = new Date(now + 3 * 86400_000 + 5 * 3600_000).toISOString();
  const in5Hours = new Date(now + 5 * 3600_000 + 12 * 60_000).toISOString();
  const weekAgo = new Date(now - 7 * 86400_000).toISOString();
  const today = new Date(now - 20 * 3600_000).toISOString();

  return (
    <SiteShell wide>
      <div className="flex flex-col gap-16">
        <SectionTitle eyebrow="Interné" as="h1">
          Design system
        </SectionTitle>

        <Block title="Farby">
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-8">
            {SWATCHES.map(([name, cls]) => (
              <li key={name} className="flex flex-col gap-1.5">
                <span className={`${cls} border-border aspect-square border`} />
                <span className="tabular-nums text-xs">{name}</span>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="Typografia">
          <p className="type-display text-display leading-[0.9]">Vyhraj hackathon.</p>
          <p className="type-display text-h1">Nadpis H1 · Inter 600</p>
          <p className="type-display text-h2">Nadpis H2</p>
          <p className="type-display text-h3">Nadpis H3</p>
          <p className="type-display text-h4">Nadpis H4</p>
          <p className="max-w-prose text-lg">
            Telo textu. Nájdi tím, postav prototyp a odpitchuj ho porote.
          </p>
          <p className="type-label text-muted-foreground">Tichý popis · Inter 500</p>
          <p className="tabular-nums text-2xl">02:14:09</p>
        </Block>

        <Block title="Tlačidlá">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Zapoj sa</Button>
            <Button variant="secondary">Sekundárne</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Zmazať</Button>
            <Button variant="link">Odkaz</Button>
            <Button disabled>Neaktívne</Button>
            <Button size="icon" aria-label="Ďalej">
              <Arrow className="size-5" />
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Malé</Button>
            <Button>Predvolené</Button>
            <Button size="lg" className="">
              Veľké CTA <Arrow className="size-5" />
            </Button>
          </div>
        </Block>

        <Block title="Formuláre">
          <div className="grid max-w-3xl gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="d-name">Názov projektu</Label>
              <Input id="d-name" placeholder="[Názov projektu]" />
              <p className="text-muted-foreground text-[13px]">Uvidí ho porota aj verejnosť.</p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="d-cat">Kategória</Label>
              <NativeSelect id="d-cat" defaultValue="a">
                <option value="a">[Kategória A]</option>
                <option value="b">[Kategória B]</option>
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="d-err">Demo</Label>
              <Input id="d-err" defaultValue="demo.sk" aria-invalid aria-describedby="d-err-msg" />
              <p id="d-err-msg" className="text-destructive text-[13px] font-semibold">
                Odkaz musí začínať https://
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="d-dis">Neaktívne pole</Label>
              <Input id="d-dis" disabled defaultValue="Uzamknuté" />
            </div>
            <div className="flex flex-col gap-2 md:col-span-2">
              <Label htmlFor="d-txt">Popis</Label>
              <Textarea id="d-txt" placeholder="Problém, riešenie, pre koho…" />
            </div>
            <Checkbox name="d-check" defaultChecked label="Súhlasím s pravidlami hackathonu." />
            <label className="flex items-center gap-3 font-semibold">
              <Switch defaultChecked aria-label="Hľadáme ľudí" /> Hľadáme ľudí
            </label>
          </div>
        </Block>

        <Block title="Štítky a stavy (nikdy len farbou)">
          <div className="flex flex-wrap items-center gap-3">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="muted">Muted</Badge>
            <Badge variant="soft">Soft</Badge>
            <Badge variant="destructive">Destructive</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status="draft" />
            <StatusBadge status="registration" />
            <StatusBadge status="live" />
            <StatusBadge status="judging" />
            <StatusBadge status="finished" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="bg-spark-soft text-spark-soft-foreground flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold rounded-xl">
              <Check /> Koncept uložený o 15:42
            </p>
            <p className="border-warning/50 bg-card rounded-xl border px-4 py-3 text-sm font-semibold">Upozornenie</p>
          </div>
        </Block>

        <Block title="Odpočet">
          <div className="grid items-end gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bg-panel flex justify-center p-6 rounded-2xl">
              <DawnCountdown
                target={in3Days}
                from={weekAgo}
                label="dní do štartu"
                description="Ukážka odpočtu v režime dní"
                className="w-[220px]"
              />
            </div>
            <div className="flex justify-center p-6">
              <DawnCountdown
                target={in5Hours}
                from={today}
                label="Do odovzdania"
                mode="hours"
                description="Ukážka odpočtu v režime hodín"
                className="w-[200px]"
              />
            </div>
            <div className="flex justify-center p-6">
              <DawnCountdown target={null} label="Čoskoro" description="Ukážka odpočtu bez termínu" className="w-[200px]" />
            </div>
            <Countdown target={in3Days} label="Do štartu" />
          </div>
        </Block>

        <Block title="Accordion">
          <Accordion type="single" collapsible className="border-border max-w-3xl border-t">
            <AccordionItem value="a">
              <AccordionTrigger>Kto sa môže zapojiť?</AccordionTrigger>
              <AccordionContent>Ktokoľvek, kto chce súťažiť.</AccordionContent>
            </AccordionItem>
            <AccordionItem value="b">
              <AccordionTrigger>Čo získa víťaz?</AccordionTrigger>
              <AccordionContent>Cenu vypísanú na stránke hackathonu.</AccordionContent>
            </AccordionItem>
          </Accordion>
        </Block>

        <Block title="Plochy">
          <div className="grid gap-5 md:grid-cols-3">
            <div className="bg-card border-border lift border p-6 rounded-2xl">Karta (lift pri hoveri)</div>
            <div className="dark bg-background text-foreground p-6">
              <span className="type-label text-ember">Tmavá plocha</span>
              <p className="text-muted-foreground mt-2">Pripnuté oznamy, kritériá poroty.</p>
            </div>
            <div className="rounded-2xl sunrise p-6">
              <span className="type-label">Hlavná cena</span>
              <p className="type-display text-h4 mt-2">[Hlavná cena]</p>
            </div>
          </div>
          <EmptyState title="Prázdny stav">
            <p>Prerušovaný rámik pre obsah, ktorý ešte neexistuje.</p>
          </EmptyState>
        </Block>
      </div>
    </SiteShell>
  );
}
