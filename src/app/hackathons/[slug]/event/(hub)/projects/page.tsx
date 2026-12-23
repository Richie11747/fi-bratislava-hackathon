import type { Metadata } from "next";
import Link from "next/link";
import { EmptyNote } from "@/components/event/empty-note";
import { ProjectStateTag } from "@/components/event/event-bits";
import { ProjectsGallery } from "@/components/event/projects-gallery";
import { CountdownText } from "@/components/features/countdown";
import { SectionTitle } from "@/components/features/hackathon-bits";
import { getLiveLeaderboard, listEventProjects, listEventTeams } from "@/lib/db/queries/event";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { eventPath } from "@/lib/hackathon/event-path";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { projectsArePublic, scoresArePublic } from "@/lib/hackathon/phases";

export const metadata: Metadata = { title: "Projekty" };

export default async function EventProjectsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { h } = await loadPublicHackathon((await params).slug);

  if (!projectsArePublic(h)) {
    // before the deadline only progress is public, never titles or links
    const teams = await listEventTeams(h.id, { withTitles: false });
    const submitted = teams.filter((t) => t.project === "submitted").length;
    const drafts = teams.filter((t) => t.project === "draft").length;
    const deadline = h.submissionDeadline ?? h.endsAt;
    return (
      <div className="flex flex-col gap-10">
        <SectionTitle as="h1" eyebrow="Galéria">
          Projekty sa ukážu po uzávierke
        </SectionTitle>
        <p className="max-w-prose text-lg leading-relaxed text-muted-foreground">
          Aby si nápady nikto neodkopíroval, názvy, popisy a odkazy na projekty sa zverejnia, keď sa skončí odovzdávanie
          {deadline && (
            <>
              {" "}
              (o <CountdownText target={deadline.toISOString()} className="font-semibold text-foreground" />)
            </>
          )}
          . Dovtedy vidíš, ako sú na tom tímy.
        </p>
        <div className="grid grid-cols-3 border-t border-border">
          {[
            ["Odovzdané", submitted],
            ["Rozpracované", drafts],
            ["Bez projektu", teams.length - submitted - drafts],
          ].map(([l, v]) => (
            <div key={l} className="flex flex-col gap-1 border-r border-border py-4 pl-1 last:border-r-0">
              <span className="type-label text-muted-foreground">{l}</span>
              <span className="type-display text-4xl tabular-nums">{v}</span>
            </div>
          ))}
        </div>
        {teams.length > 0 && (
          <ul className="border-t border-border">
            {teams.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-1 py-3"
              >
                <Link href={eventPath(h.slug, `/teams/${t.id}`)} className="font-semibold hover:underline">
                  {t.name}
                </Link>
                <ProjectStateTag state={t.project} />
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const [projects, content, board] = await Promise.all([
    listEventProjects(h.id),
    getHackathonContent(h.id),
    scoresArePublic(h) ? getLiveLeaderboard(h.id) : null,
  ]);
  const rankOf: Record<string, number> = {};
  for (const r of board?.rows ?? []) if (r.judgeCount > 0) rankOf[r.submissionId] = r.rank;

  return (
    <div className="flex flex-col gap-8">
      <SectionTitle as="h1" eyebrow={`${projects.length} odovzdaných projektov`}>
        Čo sa postavilo
      </SectionTitle>
      {projects.length === 0 ? (
        <EmptyNote>Žiadny tím neodovzdal projekt.</EmptyNote>
      ) : (
        <ProjectsGallery
          base={eventPath(h.slug)}
          projects={projects}
          categories={content.categories.map((c) => ({ id: c.id, name: c.name }))}
          rankOf={rankOf}
        />
      )}
    </div>
  );
}
