// Practice agendas are bundled at build time from the /md folder.
// Add a new `Practice_N.md` file and it shows up automatically.
const files = import.meta.glob<string>("../../md/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export type PracticeSummary = {
  slug: string;
  number: number;
  title: string;
  subtitle: string;
  /** Practice day as YYYY-MM-DD, read from the heading ("Monday Dec 14th"). */
  date: string | null;
  /** Moves taught ("Show Move") or reviewed ("Refresh") in this practice. */
  moves: { name: string; refresh: boolean }[];
};

export type Practice = PracticeSummary & { markdown: string };

// The season runs fall into spring: Jul-Dec are 2026, Jan-Jun are 2027.
const SEASON_START_YEAR = 2026;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function parseDate(heading: string): string | null {
  const m = heading.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})/i);
  if (!m) return null;
  const month = MONTHS.indexOf(m[1].toLowerCase()) + 1;
  const year = month >= 7 ? SEASON_START_YEAR : SEASON_START_YEAR + 1;
  return `${year}-${String(month).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

// Headings like "#### 3:50-3:55 Show Move (Duck Under) (5 min)" or
// "#### 3:50-3:55 - Refresh (Double Leg) (5 min)". The move is the first
// parenthesized part that is not the duration.
function parseMoves(markdown: string): Practice["moves"] {
  const moves: Practice["moves"] = [];
  for (const [, heading] of markdown.matchAll(/^#{2,6}\s+(.+)$/gm)) {
    const kind = heading.match(/\b(Show Move|Refresh)\b/i);
    if (!kind) continue;
    const name = [...heading.matchAll(/\(([^)]+)\)/g)]
      .map((m) => m[1].trim())
      .find((part) => !/^\d+\s*min$/i.test(part));
    if (!name || moves.some((m) => m.name.toLowerCase() === name.toLowerCase())) continue;
    moves.push({ name, refresh: kind[1].toLowerCase() === "refresh" });
  }
  return moves;
}

function parse(path: string, markdown: string): Practice {
  const base = path.split("/").pop()!.replace(/\.md$/, "");
  const number = Number(base.match(/(\d+)/)?.[1] ?? 0);
  const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const heading =
    markdown.match(/^#\s+(.+?)\s*$/m)?.[1] ?? base.replace(/_/g, " ");
  const [title, ...rest] = heading.split(/\s+-\s+/);
  return {
    slug,
    number,
    title,
    subtitle: rest.join(" · "),
    date: parseDate(heading),
    moves: parseMoves(markdown),
    markdown,
  };
}

const practices: Practice[] = Object.entries(files)
  .map(([path, md]) => parse(path, md))
  .sort((a, b) => a.number - b.number);

export function listPractices(): PracticeSummary[] {
  return practices.map(({ markdown: _markdown, ...summary }) => summary);
}

export function getPractice(slug: string): Practice | undefined {
  return practices.find((p) => p.slug === slug);
}
