import { z } from "zod";
import { hackathonKind } from "@/lib/db/schema";
import { uuid } from "./common";

export const hackathonKindSchema = z.object({ hackathonId: uuid, kind: z.enum(hackathonKind.enumValues) });

export const addHostSchema = z.object({
  hackathonId: uuid,
  email: z.string().trim().toLowerCase().email("Zadaj platný e-mail."),
});
