import { z } from "zod";
import { hackathonStatus } from "@/lib/db/schema";
import { SUBMISSION_ITEM_KEYS } from "@/lib/hackathon/submission-checklist";
import {
  checkbox,
  intInRange,
  optionalLocalDate,
  optionalText,
  optionalDiscordUrl,
  optionalUrl,
  requiredLocalDate,
  requiredText,
  uuid,
} from "./common";

export const createHackathonSchema = z.object({
  title: requiredText(3, 120, "Názov"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60)
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "Iba malé písmená, čísla a pomlčky."),
});

export const updateHackathonSchema = z
  .object({
    hackathonId: uuid,
    title: requiredText(3, 120, "Názov"),
    tagline: optionalText(200),
    description: optionalText(10000),
    rules: optionalText(20000),
    coverUrl: optionalUrl,
    hostName: optionalText(80),
    hostBio: optionalText(600),
    hostUrl: optionalUrl,
    hostImageUrl: optionalUrl.refine((v) => v === null || v.startsWith("https://"), "Obrázok musí byť na https://"),
    mainPrize: optionalText(120),
    mainPrizeNote: optionalText(300),
    prizeTerms: optionalText(5000),
    organizerName: optionalText(160),
    organizerSeat: optionalText(200),
    organizerIco: optionalText(20),
    organizerRegister: optionalText(200),
    organizerEmail: optionalText(200).refine(
      (v) => v === null || z.email().safeParse(v).success,
      "Zadaj platný e-mail.",
    ),
    discordUrl: optionalDiscordUrl,
    registrationOpensAt: optionalLocalDate,
    registrationClosesAt: optionalLocalDate,
    startsAt: optionalLocalDate,
    endsAt: optionalLocalDate,
    submissionDeadline: optionalLocalDate,
    minTeamSize: intInRange(1, 20),
    maxTeamSize: intInRange(1, 20),
    requiredItems: z.array(z.enum(SUBMISSION_ITEM_KEYS)),
  })
  .refine((v) => v.minTeamSize <= v.maxTeamSize, {
    path: ["maxTeamSize"],
    message: "Maximum musí byť aspoň minimum.",
  })
  .refine((v) => !v.startsAt || !v.endsAt || v.startsAt < v.endsAt, {
    path: ["endsAt"],
    message: "Koniec musí byť po začiatku.",
  })
  .refine((v) => !v.registrationOpensAt || !v.registrationClosesAt || v.registrationOpensAt < v.registrationClosesAt, {
    path: ["registrationClosesAt"],
    message: "Uzávierka musí byť po otvorení registrácie.",
  })
  .refine((v) => !v.submissionDeadline || !v.startsAt || v.submissionDeadline > v.startsAt, {
    path: ["submissionDeadline"],
    message: "Deadline musí byť po štarte.",
  });

export const hackathonStatusSchema = z.object({
  hackathonId: uuid,
  status: z.enum(hackathonStatus.enumValues),
});

/** Next year's edition: settings and content copied, every date shifted so the new start is `startsAt`. */
export const duplicateHackathonSchema = z.object({
  hackathonId: uuid,
  title: requiredText(3, 120, "Názov"),
  startsAt: requiredLocalDate,
});

export const categorySchema = z.object({
  hackathonId: uuid,
  name: requiredText(2, 80, "Názov"),
  description: optionalText(500),
  prize: optionalText(200),
  icon: optionalText(40),
});

export const updateCategorySchema = categorySchema.extend({ id: uuid });

const scheduleFields = z.object({
  hackathonId: uuid,
  title: requiredText(2, 120, "Názov"),
  description: optionalText(500),
  startsAt: requiredLocalDate,
  endsAt: optionalLocalDate,
  streamUrl: optionalUrl,
});
const endsAfterStart = (v: { startsAt: Date | null; endsAt: Date | null }) =>
  !v.endsAt || !v.startsAt || v.endsAt > v.startsAt;
const endsAfterStartIssue = { path: ["endsAt"], message: "Koniec musí byť po začiatku." };

export const scheduleItemSchema = scheduleFields.refine(endsAfterStart, endsAfterStartIssue);
export const updateScheduleItemSchema = scheduleFields.extend({ id: uuid }).refine(endsAfterStart, endsAfterStartIssue);

export const announcementSchema = z.object({
  hackathonId: uuid,
  body: requiredText(1, 2000, "Oznam"),
  pinned: checkbox,
});

export const updateAnnouncementSchema = announcementSchema.extend({ id: uuid });

export const deleteChildSchema = z.object({ hackathonId: uuid, id: uuid });

/** Moves a category or criterion one place up or down in its list. */
export const moveChildSchema = deleteChildSchema.extend({ direction: z.enum(["up", "down"]) });

/** Admin edits of a team (any team of the hackathon, unlike the leader's own team form). */
export const adminTeamSchema = z.object({ hackathonId: uuid, teamId: uuid });
export const adminRenameTeamSchema = adminTeamSchema.extend({ name: requiredText(2, 60, "Názov tímu") });
export const adminRemoveMemberSchema = adminTeamSchema.extend({ userId: uuid });
