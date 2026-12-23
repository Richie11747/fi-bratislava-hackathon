import { describe, expect, it } from "vitest";
import {
  agendaEnd,
  buildIcs,
  DEFAULT_TEAM_FILTERS,
  filterProjects,
  filterTeams,
  fold,
  sortBoardRows,
  teamFiltersFromParams,
  teamFiltersToParams,
  techStackCounts,
  type FilterableTeam,
} from "./event-filters";

const team = (id: string, over: Partial<FilterableTeam> = {}): FilterableTeam => ({
  id,
  name: `Tím ${id}`,
  description: null,
  lookingForMembers: false,
  categoryId: null,
  project: "none",
  members: [],
  ...over,
});

const teams = [
  team("A", {
    categoryId: "c1",
    lookingForMembers: true,
    members: [{ fullName: "Žofia Kováčová", skills: ["React"] }],
  }),
  team("B", { categoryId: "c2", project: "submitted", description: "Zdravotníctvo a AI" }),
  team("C", {
    categoryId: "c1",
    project: "draft",
    members: [
      { fullName: "Ján", skills: [] },
      { fullName: "Eva", skills: [] },
    ],
  }),
];

describe("fold", () => {
  it("drops diacritics and case", () => expect(fold("  Žofia ŠTÚR ")).toBe("zofia stur"));
});

describe("filterTeams", () => {
  it("returns newest first by default", () => {
    expect(filterTeams(teams, DEFAULT_TEAM_FILTERS).map((t) => t.id)).toEqual(["C", "B", "A"]);
  });
  it("searches names, description, members and skills without diacritics", () => {
    const f = (q: string) => filterTeams(teams, { ...DEFAULT_TEAM_FILTERS, q }).map((t) => t.id);
    expect(f("zofia")).toEqual(["A"]);
    expect(f("react")).toEqual(["A"]);
    expect(f("zdravotnictvo ai")).toEqual(["B"]);
    expect(f("nikto")).toEqual([]);
  });
  it("combines category, looking and project filters", () => {
    expect(filterTeams(teams, { ...DEFAULT_TEAM_FILTERS, categoryIds: ["c1"] }).map((t) => t.id)).toEqual(["C", "A"]);
    expect(
      filterTeams(teams, { ...DEFAULT_TEAM_FILTERS, categoryIds: ["c1"], lookingOnly: true }).map((t) => t.id),
    ).toEqual(["A"]);
    expect(filterTeams(teams, { ...DEFAULT_TEAM_FILTERS, project: "submitted" }).map((t) => t.id)).toEqual(["B"]);
  });
  it("sorts by name and by size", () => {
    expect(filterTeams(teams, { ...DEFAULT_TEAM_FILTERS, sort: "name" }).map((t) => t.id)).toEqual(["A", "B", "C"]);
    expect(filterTeams(teams, { ...DEFAULT_TEAM_FILTERS, sort: "size" })[0].id).toBe("C");
  });
});

describe("team filters in the URL", () => {
  it("round-trips and leaves defaults out", () => {
    expect(teamFiltersToParams(DEFAULT_TEAM_FILTERS).toString()).toBe("");
    const f = {
      q: "ai",
      categoryIds: ["c1", "c2"],
      lookingOnly: true,
      project: "draft" as const,
      sort: "size" as const,
    };
    expect(teamFiltersFromParams(teamFiltersToParams(f))).toEqual(f);
  });
  it("ignores unknown values", () => {
    const f = teamFiltersFromParams(new URLSearchParams("project=hack&sort=evil&looking=yes"));
    expect(f).toEqual(DEFAULT_TEAM_FILTERS);
  });
});

describe("projects", () => {
  const projects = [
    {
      title: "MedBot",
      summary: null,
      description: null,
      teamName: "A",
      categoryId: "c1",
      techStack: ["Next.js", "OpenAI"],
    },
    {
      title: "EcoMap",
      summary: "mapa",
      description: null,
      teamName: "B",
      categoryId: "c2",
      techStack: ["next.js", "Mapbox"],
    },
  ];
  it("filters by tech case-insensitively, category and query", () => {
    expect(filterProjects(projects, { q: "", categoryId: null, tech: "NEXT.JS" })).toHaveLength(2);
    expect(filterProjects(projects, { q: "", categoryId: "c2", tech: null })[0].title).toBe("EcoMap");
    expect(filterProjects(projects, { q: "mapa", categoryId: null, tech: null })[0].title).toBe("EcoMap");
  });
  it("counts tech, merging spellings", () => {
    expect(techStackCounts(projects)[0]).toEqual({ tech: "Next.js", count: 2 });
  });
});

describe("sortBoardRows", () => {
  const rows = [
    { rank: 1, byCriterion: { x: 5 } },
    { rank: 2, byCriterion: { x: 9 } },
  ];
  it("keeps rank order without a criterion and sorts desc with one", () => {
    expect(sortBoardRows(rows, null).map((r) => r.rank)).toEqual([1, 2]);
    expect(sortBoardRows(rows, "x").map((r) => r.rank)).toEqual([2, 1]);
  });
});

describe("buildIcs", () => {
  const ics = buildIcs(
    "FI, hackathon",
    [{ id: "1", title: "Kickoff; úvod", startsAt: new Date("2027-02-19T17:00:00Z"), url: "https://meet.example/x" }],
    new Date("2027-01-01T00:00:00Z"),
  );
  it("writes a valid VEVENT with escaped text and a 1 h default end", () => {
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("X-WR-CALNAME:FI\\, hackathon");
    expect(ics).toContain("DTSTART:20270219T170000Z");
    expect(ics).toContain("DTEND:20270219T180000Z");
    expect(ics).toContain("SUMMARY:Kickoff\\; úvod");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("folds long lines to 75 octets", () => {
    const long = buildIcs("x", [{ id: "2", title: "á".repeat(80), startsAt: new Date(0) }]);
    for (const line of long.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe("agendaEnd", () => {
  it("uses own end, then next start, then one hour", () => {
    const a = [
      { startsAt: new Date(0), endsAt: null },
      { startsAt: new Date(1000), endsAt: new Date(5000) },
    ];
    expect(agendaEnd(a, 0).getTime()).toBe(1000);
    expect(agendaEnd(a, 1).getTime()).toBe(5000);
    expect(agendaEnd([{ startsAt: new Date(0), endsAt: null }], 0).getTime()).toBe(3600_000);
  });
});
