import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import type { ShowcaseItem } from "@/lib/portal";

/** Client projects the admin marked public. Renders nothing until there are some. */
export function Showcase() {
  const { data = [] } = useQuery({
    queryKey: ["showcase"],
    queryFn: async (): Promise<ShowcaseItem[]> => {
      const sb = getSupabase();
      if (!sb) return [];
      const { data, error } = await sb.rpc("showcase");
      return error ? [] : ((data ?? []) as ShowcaseItem[]);
    },
    staleTime: 60_000,
  });
  const running = data.filter((p) => p.status !== "completed");
  const done = data.filter((p) => p.status === "completed");
  return (
    <>
      <Group title="On my desk right now" items={running} />
      <Group title="Completed projects" items={done} />
    </>
  );
}

function Group({ title, items }: { title: string; items: ShowcaseItem[] }) {
  if (!items.length) return null;
  return (
    <section className="mx-auto mt-20 max-w-6xl px-4">
      <h2 className="mb-6 text-2xl font-bold md:text-3xl">{title}</h2>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => (
          <li key={p.id}>
            {p.thumbnail_url ? (
              <img
                src={p.thumbnail_url}
                alt=""
                loading="lazy"
                className="aspect-video w-full rounded-lg border object-cover"
              />
            ) : (
              <div className="grid aspect-video place-items-center rounded-lg bg-secondary font-display text-3xl font-bold">
                {p.title.slice(0, 1)}
              </div>
            )}
            <h3 className="mt-3 text-lg font-bold">{p.title}</h3>
            <p className="text-sm text-muted-foreground">{p.summary}</p>
            {p.status !== "completed" && (
              <p className="mt-1 text-sm font-medium">{p.progress}% done</p>
            )}
            {p.demo_url && /^https?:\/\//.test(p.demo_url) && (
              <a
                href={p.demo_url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                {p.status === "completed" ? "Visit site" : "View current demo"}
                <ArrowUpRight className="h-4 w-4" />
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
