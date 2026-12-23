import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
// Supabase-managed auth.users: imported (NOT exported) so drizzle-kit references it in FKs but never creates it.
import { authUsers } from "drizzle-orm/supabase";

/**
 * Database schema (Postgres / Supabase).
 * Migrations: `npm run db:generate` → `npm run db:migrate`.
 * RLS policies live in a separate custom migration (drizzle/*_rls.sql).
 */

// ---------- enums ----------
export const userRole = pgEnum("user_role", ["participant", "mentor", "judge", "organizer", "admin"]);
export const hackathonStatus = pgEnum("hackathon_status", ["draft", "registration", "live", "judging", "finished"]);
export const registrationStatus = pgEnum("registration_status", ["pending", "approved", "rejected", "withdrawn"]);
export const teamMemberRole = pgEnum("team_member_role", ["leader", "member"]);
/** "main" = the event on the home page, "hosted" = a separate event run by its own host. */
export const hackathonKind = pgEnum("hackathon_kind", ["main", "hosted"]);
export const applicationStatus = pgEnum("application_status", ["pending", "approved", "rejected"]);
export const inviteStatus = pgEnum("invite_status", ["pending", "accepted", "declined", "revoked", "expired"]);

// ---------- helpers ----------
const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());

// ---------- users ----------
export const profiles = pgTable("profiles", {
  id: uuid("id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  fullName: text("full_name"),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  skills: text("skills").array().notNull().default([]),
  linkedinUrl: text("linkedin_url"),
  githubUrl: text("github_url"),
  /** Set when the GitHub link came from a linked GitHub account (OAuth), not typed by hand. */
  githubVerifiedAt: timestamp("github_verified_at", { withTimezone: true }),
  websiteUrl: text("website_url"),
  role: userRole("role").notNull().default("participant"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------- hackathons ----------
export const hackathons = pgTable("hackathons", {
  id: id(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  tagline: text("tagline"),
  description: text("description"),
  coverUrl: text("cover_url"),
  /** Invite link to the event's Discord server, shown in the lobby and the event hub. */
  discordUrl: text("discord_url"),
  rules: text("rules"), // markdown
  status: hackathonStatus("status").notNull().default("draft"),
  registrationOpensAt: timestamp("registration_opens_at", { withTimezone: true }),
  registrationClosesAt: timestamp("registration_closes_at", { withTimezone: true }),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  submissionDeadline: timestamp("submission_deadline", { withTimezone: true }),
  minTeamSize: integer("min_team_size").notNull().default(1),
  maxTeamSize: integer("max_team_size").notNull().default(5),
  /** Keys of SUBMISSION_ITEMS a team must hand in; empty = a repository or a demo is enough. */
  requiredItems: text("required_items")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  kind: hackathonKind("kind").notNull().default("main"),
  // Who hosts it, shown on the card and the page (hosted hackathons; optional for main ones)
  hostName: text("host_name"),
  hostBio: text("host_bio"),
  hostUrl: text("host_url"),
  hostImageUrl: text("host_image_url"),
  /** What the overall winner gets. Null = the prize block is not shown. */
  mainPrize: text("main_prize"),
  mainPrizeNote: text("main_prize_note"),
  // The legal organizer named in the competition terms. Has to be complete before the hackathon goes public.
  organizerName: text("organizer_name"),
  organizerSeat: text("organizer_seat"),
  organizerIco: text("organizer_ico"),
  organizerRegister: text("organizer_register"),
  organizerEmail: text("organizer_email"),
  prizeTerms: text("prize_terms"),
  /** A host asked for approval; only an organizer opens registration. Cleared by the decision. */
  reviewRequestedAt: timestamp("review_requested_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => profiles.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Who may manage one hackathon without being an organizer (lib/auth/hackathon-access.ts). */
export const hackathonHosts = pgTable(
  "hackathon_hosts",
  {
    id: id(),
    hackathonId: uuid("hackathon_id")
      .notNull()
      .references(() => hackathons.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("hackathon_hosts_uq").on(t.hackathonId, t.userId),
    index("hackathon_hosts_user_idx").on(t.userId),
  ],
);

/** Requests from the former public page /hostuj. Nothing writes here now; kept so old ones can be exported and expire. */
export const hostApplications = pgTable(
  "host_applications",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    hostName: text("host_name").notNull(),
    /** person, creator, community, school, company or other. */
    hostType: text("host_type").notNull(),
    profileUrl: text("profile_url").notNull(),
    audience: text("audience"),
    title: text("title").notNull(),
    idea: text("idea").notNull(),
    preferredDate: text("preferred_date"),
    status: applicationStatus("status").notNull().default("pending"),
    /** The organizer's message to the applicant. */
    decisionNote: text("decision_note"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    hackathonId: uuid("hackathon_id").references(() => hackathons.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("host_applications_status_idx").on(t.status, t.createdAt),
    index("host_applications_user_idx").on(t.userId),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: id(),
    hackathonId: uuid("hackathon_id")
      .notNull()
      .references(() => hackathons.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    icon: text("icon"),
    prize: text("prize"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("categories_hackathon_idx").on(t.hackathonId)],
);

export const registrations = pgTable(
  "registrations",
  {
    id: id(),
    hackathonId: uuid("hackathon_id")
      .notNull()
      .references(() => hackathons.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    status: registrationStatus("status").notNull().default("approved"),
    acceptedRulesAt: timestamp("accepted_rules_at", { withTimezone: true }).notNull(),
    /** When the person was shown the privacy notice. Registration rests on the contract, so this is not a consent. */
    acceptedPrivacyAt: timestamp("accepted_privacy_at", { withTimezone: true }).notNull(),
    /** Null only for registrations made before the 18+ rule. */
    confirmedAdultAt: timestamp("confirmed_adult_at", { withTimezone: true }),
    /** LEGAL.version of the terms that were accepted. */
    termsVersion: text("terms_version"),
    // Voluntary consents (lib/consents.ts): null = not given or withdrawn
    newsletterConsentAt: timestamp("newsletter_consent_at", { withTimezone: true }),
    mediaConsentAt: timestamp("media_consent_at", { withTimezone: true }),
    partnersConsentAt: timestamp("partners_consent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("registrations_user_hackathon_uq").on(t.hackathonId, t.userId)],
);

// ---------- teams ----------
export const teams = pgTable(
  "teams",
  {
    id: id(),
    hackathonId: uuid("hackathon_id")
      .notNull()
      .references(() => hackathons.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    description: text("description"),
    logoUrl: text("logo_url"),
    inviteCode: text("invite_code").notNull().unique(),
    leaderId: uuid("leader_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    lookingForMembers: boolean("looking_for_members").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("teams_hackathon_name_uq").on(t.hackathonId, t.name),
    index("teams_hackathon_idx").on(t.hackathonId),
  ],
);

export const teamMembers = pgTable(
  "team_members",
  {
    id: id(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    // denormalized so the DB can enforce "one team per user per hackathon"
    hackathonId: uuid("hackathon_id")
      .notNull()
      .references(() => hackathons.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: teamMemberRole("role").notNull().default("member"),
    joinedAt: createdAt(),
  },
  (t) => [
    uniqueIndex("team_members_user_hackathon_uq").on(t.hackathonId, t.userId),
    index("team_members_team_idx").on(t.teamId),
  ],
);

export const teamInvites = pgTable(
  "team_invites",
  {
    id: id(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    invitedBy: uuid("invited_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    status: inviteStatus("status").notNull().default("pending"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("team_invites_email_idx").on(t.email)],
);

export const joinRequests = pgTable(
  "join_requests",
  {
    id: id(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    message: text("message"),
    status: inviteStatus("status").notNull().default("pending"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("join_requests_team_user_uq").on(t.teamId, t.userId)],
);

// ---------- submissions & judging ----------
export const submissions = pgTable("submissions", {
  id: id(),
  teamId: uuid("team_id")
    .notNull()
    .unique()
    .references(() => teams.id, { onDelete: "cascade" }),
  hackathonId: uuid("hackathon_id")
    .notNull()
    .references(() => hackathons.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  summary: text("summary"),
  description: text("description"),
  repoUrl: text("repo_url"),
  demoUrl: text("demo_url"),
  videoUrl: text("video_url"),
  pitchDeckPath: text("pitch_deck_path"), // Supabase Storage path
  techStack: text("tech_stack").array().notNull().default([]),
  // Short AI-written overview for judges and the gallery (generated by an organizer, see lib/ai/project-summary)
  aiSummary: text("ai_summary"),
  aiSummaryAt: timestamp("ai_summary_at", { withTimezone: true }),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  locked: boolean("locked").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const judgingCriteria = pgTable("judging_criteria", {
  id: id(),
  hackathonId: uuid("hackathon_id")
    .notNull()
    .references(() => hackathons.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  weight: integer("weight").notNull().default(1),
  maxScore: integer("max_score").notNull().default(10),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const judgeAssignments = pgTable(
  "judge_assignments",
  {
    id: id(),
    hackathonId: uuid("hackathon_id")
      .notNull()
      .references(() => hackathons.id, { onDelete: "cascade" }),
    judgeId: uuid("judge_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "cascade" }), // null = all categories
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("judge_assignments_uq").on(t.hackathonId, t.judgeId, t.categoryId)],
);

export const scores = pgTable(
  "scores",
  {
    id: id(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    judgeId: uuid("judge_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    criterionId: uuid("criterion_id")
      .notNull()
      .references(() => judgingCriteria.id, { onDelete: "cascade" }),
    value: integer("value").notNull(),
    comment: text("comment"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("scores_uq").on(t.submissionId, t.judgeId, t.criterionId)],
);

/** A judge who is close to a team declares it here and then neither scores nor affects that project. */
export const judgeConflicts = pgTable(
  "judge_conflicts",
  {
    id: id(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    judgeId: uuid("judge_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("judge_conflicts_uq").on(t.submissionId, t.judgeId)],
);

export const results = pgTable("results", {
  id: id(),
  hackathonId: uuid("hackathon_id")
    .notNull()
    .references(() => hackathons.id, { onDelete: "cascade" }),
  categoryId: uuid("category_id").references(() => categories.id, { onDelete: "cascade" }), // null = overall
  submissionId: uuid("submission_id")
    .notNull()
    .references(() => submissions.id, { onDelete: "cascade" }),
  rank: integer("rank").notNull(),
  prizeLabel: text("prize_label"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});

// ---------- live event ----------
export const announcements = pgTable(
  "announcements",
  {
    id: id(),
    hackathonId: uuid("hackathon_id")
      .notNull()
      .references(() => hackathons.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => profiles.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    pinned: boolean("pinned").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("announcements_hackathon_idx").on(t.hackathonId, t.createdAt)],
);

export const scheduleItems = pgTable("schedule_items", {
  id: id(),
  hackathonId: uuid("hackathon_id")
    .notNull()
    .references(() => hackathons.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  streamUrl: text("stream_url"),
});

export const mentorSlots = pgTable("mentor_slots", {
  id: id(),
  hackathonId: uuid("hackathon_id")
    .notNull()
    .references(() => hackathons.id, { onDelete: "cascade" }),
  mentorId: uuid("mentor_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  meetingUrl: text("meeting_url"),
  bookedByTeamId: uuid("booked_by_team_id").references(() => teams.id, { onDelete: "set null" }),
});

export const auditLog = pgTable("audit_log", {
  id: id(),
  actorId: uuid("actor_id").references(() => profiles.id, { onDelete: "set null" }),
  hackathonId: uuid("hackathon_id").references(() => hackathons.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: uuid("entity_id"),
  metadata: jsonb("metadata"),
  createdAt: createdAt(),
});

/**
 * Fixed-window counters for abuse limits (sign-in e-mails). Shared by every server instance, unlike
 * memory. Keys are SHA-256 hashes, so no e-mail or IP address is stored here.
 */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull(),
});

/**
 * Judges and mentors named on the public page /porota (organizers edit them in Admin → Ľudia). Only people who agreed
 * to be named; not linked to accounts (an app account for judging or mentoring is set up separately).
 */
export const publicPeople = pgTable("public_people", {
  id: id(),
  /** "judge" or "mentor" (validated in lib/validations/people.ts). */
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  company: text("company"),
  linkedinUrl: text("linkedin_url"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export type Profile = typeof profiles.$inferSelect;
export type PublicPersonRow = typeof publicPeople.$inferSelect;
export type UserRole = (typeof userRole.enumValues)[number];
export type Hackathon = typeof hackathons.$inferSelect;
export type HackathonKind = (typeof hackathonKind.enumValues)[number];
export type HostApplication = typeof hostApplications.$inferSelect;
export type HackathonStatus = (typeof hackathonStatus.enumValues)[number];
