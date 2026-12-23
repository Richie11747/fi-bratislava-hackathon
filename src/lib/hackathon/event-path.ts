/** Addresses of the event hub, the live side of one hackathon: overview, teams, leaderboard, projects, program. */
export const eventPath = (slug: string, sub = "") => `/hackathons/${slug}/event${sub}`;
