/** Who may move a hackathon between the draft and the public site. Pure. */

/** "registration" and later are public. Only an organizer moves a hackathon across that line, in either direction. */
export function statusChangeNeedsOrganizer(from: string, to: string): boolean {
  return from !== to && (from === "draft" || to === "draft");
}
