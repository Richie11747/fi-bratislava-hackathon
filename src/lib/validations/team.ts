import { z } from "zod";
import { checkbox, optionalText, optionalUrl, optionalUuid, requiredText, uuid } from "./common";

/** Voluntary, see lib/consents.ts. */
const consents = { newsletter: checkbox, media: checkbox, partners: checkbox };

export const registrationSchema = z.object({
  hackathonId: uuid,
  acceptRules: checkbox.refine((v) => v, "Bez súhlasu s podmienkami sa nedá registrovať."),
  confirmAdult: checkbox.refine((v) => v, "Súťažiť môžu iba ľudia od 18 rokov."),
  // An acknowledgement, not a consent: registration rests on the contract (the terms), see the privacy policy.
  acknowledgePrivacy: checkbox.refine((v) => v, "Pred registráciou si prečítaj Zásady ochrany osobných údajov."),
  ...consents,
});

export const consentsSchema = z.object({ registrationId: uuid, ...consents });

export const hackathonIdSchema = z.object({ hackathonId: uuid });
export const teamIdSchema = z.object({ teamId: uuid });

export const createTeamSchema = z.object({
  hackathonId: uuid,
  name: requiredText(2, 60, "Názov tímu"),
  description: optionalText(500),
  categoryId: optionalUuid,
});

export const updateTeamSchema = createTeamSchema.omit({ hackathonId: true }).extend({
  teamId: uuid,
  lookingForMembers: checkbox,
});

export const inviteCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6,12}$/, "Neplatný kód pozvánky."),
});

export const inviteByEmailSchema = z.object({
  teamId: uuid,
  email: z.string().trim().toLowerCase().email("Zadaj platný e-mail."),
});

export const removeMemberSchema = z.object({ teamId: uuid, userId: uuid });

export const joinRequestSchema = z.object({ teamId: uuid, message: optionalText(500) });

export const respondJoinRequestSchema = z.object({
  requestId: uuid,
  decision: z.enum(["accept", "decline"]),
});

export const submissionSchema = z.object({
  teamId: uuid,
  title: requiredText(2, 120, "Názov projektu"),
  summary: optionalText(280),
  description: optionalText(10000),
  repoUrl: optionalUrl,
  demoUrl: optionalUrl,
  videoUrl: optionalUrl,
  techStack: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20),
    ),
  intent: z.enum(["save", "submit", "unsubmit"]).default("save"),
  confirmRules: checkbox,
});

export const lookingForMembersSchema = z.object({ teamId: uuid, lookingForMembers: checkbox });
