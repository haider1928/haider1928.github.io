import {
  Bot, Check, ChevronDown, CreditCard, Database, FileText, FlaskConical,
  Hammer, Palette, Rocket, Search, ShieldCheck, type LucideIcon,
} from "lucide-react";
import { overall, percent, type Timeline } from "@/lib/portal";

const icons: Record<string, LucideIcon> = {
  discovery: Search, design: Palette, build: Hammer, content: FileText, payment: CreditCard,
  security: ShieldCheck, test: FlaskConical, launch: Rocket, database: Database, ai: Bot,
};

/** Roadmap of big stages; each opens to its subtasks. Pass onToggle to make tasks editable. */
export function TimelineView({
  timeline,
  onToggle,
}: {
  timeline: Timeline;
  onToggle?: (stage: number, task: number) => void;
}) {
  if (!timeline.stages.length)
    return <p className="text-muted-foreground">The roadmap will appear here soon.</p>;
  const total = overall(timeline);
  const current = timeline.stages.findIndex((s) => percent(s.tasks) < 100);
  return (
    <div>
      <div className="mb-6">
        <p className="font-display text-4xl font-extrabold">{total}%</p>
        <div
          role="progressbar"
          aria-label="Overall progress"
          aria-valuenow={total}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 h-2 overflow-hidden rounded-full bg-secondary"
        >
          <div className="h-full bg-primary" style={{ width: `${total}%` }} />
        </div>
      </div>
      <ol>
        {timeline.stages.map((s, i) => {
          const p = percent(s.tasks);
          const Icon = p === 100 ? Check : (icons[s.icon] ?? Hammer);
          const last = i === timeline.stages.length - 1;
          return (
            <li key={`${i}-${s.title}`} className="relative pb-4 pl-16">
              {!last && (
                <span
                  className={`absolute bottom-0 left-[1.4rem] top-12 w-0.5 ${p === 100 ? "bg-primary" : "bg-secondary"}`}
                />
              )}
              <span
                className={`absolute left-0 top-0 grid h-12 w-12 place-items-center rounded-full border-2 ${
                  p === 100
                    ? "border-primary bg-primary text-primary-foreground"
                    : i === current
                      ? "border-primary bg-card text-primary"
                      : "border-border bg-card text-muted-foreground"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <details className="surface group p-4" open={i === current}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                  <span className="font-semibold">{s.title}</span>
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    {p}% <ChevronDown className="h-4 w-4 group-open:rotate-180" />
                  </span>
                </summary>
                {s.note && <p className="mt-2 text-sm text-muted-foreground">{s.note}</p>}
                <ul className="mt-3 grid gap-2">
                  {s.tasks.map((t, j) => (
                    <li key={`${j}-${t.title}`}>
                      <label className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="mt-1 accent-[var(--primary)]"
                          checked={t.done}
                          disabled={!onToggle}
                          onChange={() => onToggle?.(i, j)}
                        />
                        <span className={t.done ? "text-muted-foreground line-through" : ""}>
                          {t.title}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
