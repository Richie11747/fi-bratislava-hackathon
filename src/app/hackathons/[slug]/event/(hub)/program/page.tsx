import type { Metadata } from "next";
import { ProgramList } from "@/components/event/program-list";
import { SectionTitle } from "@/components/features/hackathon-bits";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { formatDate } from "@/lib/time";

import { loadPublicHackathon } from "@/lib/hackathon/page-context";

export const metadata: Metadata = { title: "Program" };

export default async function EventProgramPage({ params }: { params: Promise<{ slug: string }> }) {
  const { h } = await loadPublicHackathon((await params).slug);
  const { schedule } = await getHackathonContent(h.id);

  return (
    <div className="flex flex-col gap-8">
      <SectionTitle as="h1" eyebrow={`${formatDate(h.startsAt)} – ${formatDate(h.endsAt)} · bratislavský čas`}>
        Program
      </SectionTitle>
      <ProgramList
        eventTitle={h.title}
        slug={h.slug}
        items={schedule.map((s) => ({
          id: s.id,
          title: s.title,
          description: s.description,
          startsAt: s.startsAt.toISOString(),
          endsAt: s.endsAt?.toISOString() ?? null,
          streamUrl: s.streamUrl,
        }))}
      />
    </div>
  );
}
