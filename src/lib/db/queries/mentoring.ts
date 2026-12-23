import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const { mentorSlots, profiles, teams } = schema;

/** All mentor slots of a hackathon, earliest first, with the mentor and the booking team. */
export function listMentorSlots(hackathonId: string) {
  return db()
    .select({
      id: mentorSlots.id,
      startsAt: mentorSlots.startsAt,
      endsAt: mentorSlots.endsAt,
      meetingUrl: mentorSlots.meetingUrl,
      mentorName: profiles.fullName,
      mentorEmail: profiles.email,
      mentorBio: profiles.bio,
      bookedByTeamId: mentorSlots.bookedByTeamId,
      bookedByTeamName: teams.name,
    })
    .from(mentorSlots)
    .innerJoin(profiles, eq(profiles.id, mentorSlots.mentorId))
    .leftJoin(teams, eq(teams.id, mentorSlots.bookedByTeamId))
    .where(eq(mentorSlots.hackathonId, hackathonId))
    .orderBy(asc(mentorSlots.startsAt));
}

export type MentorSlotRow = Awaited<ReturnType<typeof listMentorSlots>>[number];
