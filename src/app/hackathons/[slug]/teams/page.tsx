import type { Metadata } from "next";
import Link from "next/link";
import { initials } from "@/components/features/hackathon-bits";
import { TeamsBrowser } from "@/components/features/teams-browser";
import { HackathonRoom } from "@/components/layout/hackathon-room";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { listTeamMemberInitials } from "@/lib/db/queries/results";
import { getMembership, listMyPendingRequestTeamIds, listTeams } from "@/lib/db/queries/teams";
import { loadParticipantHackathon } from "@/lib/hackathon/page-context";
import { canManageTeams, teamHasRoom } from "@/lib/hackathon/rules";
import { counted } from "@/lib/format";

export const metadata: Metadata = { title: "Tímy" };

export default async function TeamsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { h, user } = await loadParticipantHackathon(slug, `/hackathons/${slug}/teams`);
  const [teams, membership, pending, members, content] = await Promise.all([
    listTeams(h.id),
    getMembership(h.id, user.id),
    listMyPendingRequestTeamIds(user.id),
    listTeamMemberInitials(h.id, (n) => initials(n)),
    getHackathonContent(h.id),
  ]);
  const hiring = teams.filter((t) => t.lookingForMembers && teamHasRoom(t.memberCount, h.maxTeamSize)).length;
  const open = canManageTeams(h);

  return (
    <HackathonRoom h={h} user={user} current="teams">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="type-display text-5xl leading-none">Tímy</h1>
            <span className="text-sm text-muted-foreground tabular-nums">
              {counted(teams.length, "tím", "tímy", "tímov")} · {hiring}{" "}
              {hiring >= 2 && hiring <= 4 ? "hľadajú" : "hľadá"} ľudí
            </span>
          </div>
          {!membership && open && (
            <Link
              href={`/hackathons/${slug}/team`}
              className="rounded-full bg-primary px-[22px] py-4 text-[15px] font-semibold text-primary-foreground transition-[background-color,box-shadow] hover:bg-accent"
            >
              + Založiť tím
            </Link>
          )}
        </div>

        <TeamsBrowser
          maxTeamSize={h.maxTeamSize}
          canRequest={!membership && open}
          lobbyHref={`/hackathons/${slug}/lobby`}
          categories={content.categories.map((c) => c.name)}
          teams={teams.map((t) => ({
            id: t.id,
            name: t.name,
            description: t.description,
            categoryName: t.categoryName,
            lookingForMembers: t.lookingForMembers,
            memberCount: t.memberCount,
            members: members.get(t.id) ?? [],
            requested: pending.has(t.id),
            mine: membership?.teamId === t.id,
          }))}
        />
      </div>
    </HackathonRoom>
  );
}
