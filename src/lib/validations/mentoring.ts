import { z } from "zod";
import { optionalUrl, requiredLocalDate, uuid } from "./common";

export const mentorSlotSchema = z
  .object({
    hackathonId: uuid,
    email: z.string().trim().toLowerCase().email("Zadaj platný e-mail."),
    startsAt: requiredLocalDate,
    endsAt: requiredLocalDate,
    meetingUrl: optionalUrl,
  })
  .refine((v) => !v.startsAt || !v.endsAt || v.endsAt > v.startsAt, {
    path: ["endsAt"],
    message: "Koniec musí byť po začiatku.",
  });

/** Changing a slot's time or call link; the mentor stays (a different mentor is a new slot). */
export const updateMentorSlotSchema = z
  .object({
    hackathonId: uuid,
    id: uuid,
    startsAt: requiredLocalDate,
    endsAt: requiredLocalDate,
    meetingUrl: optionalUrl,
  })
  .refine((v) => !v.startsAt || !v.endsAt || v.endsAt > v.startsAt, {
    path: ["endsAt"],
    message: "Koniec musí byť po začiatku.",
  });

export const slotIdSchema = z.object({ slotId: uuid });
