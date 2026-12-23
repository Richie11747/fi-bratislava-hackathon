import type { Metadata } from "next";
import { Suspense } from "react";
import { TeamsExplorer } from "@/components/event/teams-explorer";
import { SectionTitle } from "@/components/features/hackathon-bits";
import { listEventTeams } from "@/lib/db/queries/event";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { eventPath } from "@/lib/hackathon/event-path";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { projectsArePublic } from "@/lib/hackathon/phases";
import { counted } from "@/lib/format";

export const metadata: Metadata = { title: "Tímy" };

export default async function EventTeamsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { h } = await loadPublicHackathon((await params).slug);
  const projectsPublic = projectsArePublic(h);
  const [teams, content] = await Promise.all([
    listEventTeams(h.id, { withTitles: projectsPublic }),
    getHackathonContent(h.id),
  ]);
  const people = teams.reduce((a, t) => a + t.members.length, 0);

  return (
    <div className="flex flex-col gap-8">
      <SectionTitle
        as="h1"
        eyebrow={`${counted(teams.length, "tím", "tímy", "tímov")} · ${counted(people, "človek", "ľudia", "ľudí")}`}
      >
        Kto stavia
      </SectionTitle>
      <p className="max-w-prose text-lg leading-relaxed text-muted-foreground">
        Všetky tímy eventu. Filtruj podľa kategórie, hľadaj podľa zručnosti alebo nájdi tím, ktorý ešte hľadá ľudí.
      </p>
      <Suspense>
        <TeamsExplorer
          base={eventPath(h.slug)}
          teams={teams}
          categories={content.categories.map((c) => ({ id: c.id, name: c.name }))}
          maxTeamSize={h.maxTeamSize}
          joinHref={`/hackathons/${h.slug}/teams`}
          projectsPublic={projectsPublic}
        />
      </Suspense>
    </div>
  );
}
