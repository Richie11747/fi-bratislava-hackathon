/**
 * When may a user delete their own account, and what happens to the teams they lead.
 * Pure rules, unit-tested; the server action (lib/actions/account.ts) applies them in one transaction.
 */

export type DeletionMembership = {
  teamId: string;
  hackathonStatus: string;
  isLeader: boolean;
  /** Other members, oldest first: the first one takes over as leader. */
  otherMemberIds: string[];
};

type DeletionPlan =
  | { ok: false; reason: string }
  | { ok: true; transfer: { teamId: string; newLeaderId: string }[]; deleteTeams: string[] };

const RUNNING = new Set(["registration", "live", "judging"]);

export function planAccountDeletion(
  role: string,
  memberships: DeletionMembership[],
  /** Statuses of the hackathons the user hosts. */
  hostedStatuses: string[] = [],
): DeletionPlan {
  if (role !== "participant")
    return {
      ok: false,
      reason: "Účet poroty alebo organizátora zmaže administrátor (jeho hodnotenia sú súčasťou výsledkov). Napíš nám.",
    };
  if (memberships.some((m) => RUNNING.has(m.hackathonStatus)))
    return {
      ok: false,
      reason: "Si v tíme hackathonu, ktorý ešte prebieha. Najprv z tímu odíď (alebo počkaj do konca hackathonu).",
    };
  if (hostedStatuses.some((s) => RUNNING.has(s)))
    return {
      ok: false,
      reason: "Si hostiteľom hackathonu, ktorý ešte prebieha. Počkaj do jeho konca alebo nám napíš.",
    };

  const transfer: { teamId: string; newLeaderId: string }[] = [];
  const deleteTeams: string[] = [];
  for (const m of memberships) {
    if (!m.isLeader) continue;
    const [next] = m.otherMemberIds;
    if (next) transfer.push({ teamId: m.teamId, newLeaderId: next });
    else deleteTeams.push(m.teamId);
  }
  return { ok: true, transfer, deleteTeams };
}
