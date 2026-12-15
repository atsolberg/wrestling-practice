import { Link } from "react-router";
import type { Route } from "./+types/home";
import { listPractices, type PracticeSummary } from "~/lib/practices.server";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Osseo Wrestling Practice Plans" },
    {
      name: "description",
      content: "Practice agendas for the Osseo High School wrestling team.",
    },
  ];
}

export function loader() {
  // "Today" in the team's time zone, as YYYY-MM-DD.
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
  }).format(new Date());

  const all = listPractices();
  // Today first, then later practices in date order. Undated ones go last.
  const upcoming = all
    .filter((p) => p.date === null || p.date >= today)
    .sort((a, b) =>
      a.date === b.date
        ? a.number - b.number
        : a.date === null
          ? 1
          : b.date === null
            ? -1
            : a.date.localeCompare(b.date),
    );
  // Most recent past practice first.
  const past = all
    .filter((p) => p.date !== null && p.date < today)
    .sort((a, b) => b.date!.localeCompare(a.date!) || b.number - a.number);

  return { today, upcoming, past };
}

function PracticeCard({
  practice: p,
  past = false,
  isToday = false,
}: {
  practice: PracticeSummary;
  past?: boolean;
  isToday?: boolean;
}) {
  return (
    <li>
      <Link
        to={`/practices/${p.slug}`}
        prefetch="intent"
        className={`group flex items-center gap-4 rounded-xl border p-4 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          past
            ? "border-line bg-surface/60 hover:border-muted"
            : isToday
              ? "border-primary bg-surface shadow-md hover:shadow-lg"
              : "border-line bg-surface hover:border-primary hover:shadow-md"
        }`}
      >
        <span
          className={`grid size-12 shrink-0 place-items-center rounded-lg text-xl font-black ${
            past ? "bg-muted/12 text-muted" : "bg-primary/12 text-primary"
          }`}
        >
          {p.number}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`flex items-center gap-2 font-bold ${
              past ? "text-muted group-hover:text-fg" : "text-fg group-hover:text-primary"
            }`}
          >
            {p.title}
            {isToday && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold tracking-wide text-white uppercase">
                Today
              </span>
            )}
          </span>
          {p.subtitle && (
            <span className="block text-sm text-muted">{p.subtitle}</span>
          )}
          {p.moves.length > 0 && (
            <span className="mt-2 flex flex-wrap gap-1.5">
              {p.moves.map((m) => (
                <span
                  key={m.name}
                  className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                    past
                      ? "border-line text-muted"
                      : "border-primary/30 bg-primary/8 text-fg"
                  }`}
                >
                  {m.refresh && (
                    <span className="mr-1 text-muted" title="Refresh">
                      ↻
                    </span>
                  )}
                  {m.name}
                </span>
              ))}
            </span>
          )}
        </span>
        <span
          aria-hidden
          className={`text-muted transition group-hover:translate-x-0.5 ${
            past ? "group-hover:text-fg" : "group-hover:text-primary"
          }`}
        >
          →
        </span>
      </Link>
    </li>
  );
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { today, upcoming, past } = loaderData;
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <p className="text-sm font-semibold tracking-wide text-primary uppercase">
        2026 / 2027 Season
      </p>
      <h1 className="mt-1 text-3xl font-black tracking-tight text-fg sm:text-4xl">
        Practice Plans
      </h1>

      <ul className="mt-8 grid grid-cols-1 gap-3">
        {upcoming.map((p) => (
          <PracticeCard key={p.slug} practice={p} isToday={p.date === today} />
        ))}
      </ul>

      {past.length > 0 && (
        <>
          <div className="mt-10 mb-4 flex items-center gap-3">
            <span className="text-xs font-bold tracking-wide text-muted uppercase">
              Past practices
            </span>
            <hr className="flex-1 border-t-2 border-muted/40" />
          </div>
          <ul className="grid grid-cols-1 gap-3">
            {past.map((p) => (
              <PracticeCard key={p.slug} practice={p} past />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
