import { Link, useRouterState } from "@tanstack/react-router";
import { MessagesSquare, X } from "lucide-react";
import { useState } from "react";
import { askAssistant } from "@/lib/portal.functions";

type Photo = { id: string; thumbnail: string; foreign_landing_url: string; creator?: string };
type Msg = {
  role: "user" | "model";
  text: string;
  services?: { slug: string; name: string }[];
  photos?: Photo[];
};

/** Reference photos from Openverse (openly licensed, no key needed). */
async function findPhotos(q: string): Promise<Photo[]> {
  try {
    const res = await fetch(
      `https://api.openverse.org/v1/images/?page_size=4&q=${encodeURIComponent(q)}`,
    );
    return res.ok ? (((await res.json()) as { results: Photo[] }).results ?? []) : [];
  } catch {
    return [];
  }
}

export function Assistant() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  if (path.startsWith("/admin")) return null;

  async function send() {
    const q = text.trim();
    if (!q || busy) return;
    const next: Msg[] = [...messages, { role: "user", text: q }];
    setMessages(next);
    setText("");
    setBusy(true);
    try {
      const r = await askAssistant({
        data: {
          messages: next.slice(-9).map((m) => ({ role: m.role, text: m.text.slice(0, 800) })),
        },
      });
      const photos = r.imageQuery ? await findPhotos(r.imageQuery) : [];
      setMessages([...next, { role: "model", text: r.reply, services: r.services, photos }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      setMessages([...next, { role: "model", text: msg }]);
    }
    setBusy(false);
  }

  return (
    <div className="fixed bottom-4 left-4 z-50">
      {open && (
        <section
          aria-label="AI assistant"
          className="surface mb-2 flex h-[28rem] max-h-[70vh] w-[min(22rem,calc(100vw-2rem))] flex-col shadow-2xl"
        >
          <div className="flex items-center justify-between border-b p-3">
            <p className="font-semibold">Ask what you need</p>
            <button aria-label="Close assistant" onClick={() => setOpen(false)}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm" aria-live="polite">
            <p className="text-muted-foreground">
              Describe your business or idea and I'll suggest services. I'm an AI, so confirm details
              with Haider. Messages are processed by Google's AI, so don't share anything private.
            </p>
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "ml-8 rounded-lg bg-accent p-2" : ""}>
                <p className="whitespace-pre-line">{m.text}</p>
                {m.services?.map((s) => (
                  <Link key={s.slug} to="/services/$slug" params={{ slug: s.slug }} className="mt-1 block font-semibold text-primary hover:underline">
                    {s.name}
                  </Link>
                ))}
                {!!m.photos?.length && (
                  <>
                    <div className="mt-2 grid grid-cols-2 gap-1">
                      {m.photos.map((p) => (
                        <a key={p.id} href={p.foreign_landing_url} target="_blank" rel="noreferrer" title={p.creator ?? "Source"}>
                          <img src={p.thumbnail} alt="Reference" loading="lazy" className="aspect-square w-full rounded object-cover" />
                        </a>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Mood references from Openverse, not my work. Tap a photo for its credit.
                    </p>
                  </>
                )}
              </div>
            ))}
            {busy && <p className="text-muted-foreground">Thinking…</p>}
          </div>
          <form
            className="flex gap-2 border-t p-2"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <input className="h-10 min-w-0 flex-1 rounded-md border border-input px-3 text-sm" aria-label="Your question" placeholder="I run a coffee shop…" maxLength={800} value={text} onChange={(e) => setText(e.target.value)} />
            <button className="rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground" disabled={busy}>
              Send
            </button>
          </form>
        </section>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-semibold text-background shadow-lg"
      >
        <MessagesSquare className="h-4 w-4" /> Ask AI
      </button>
    </div>
  );
}
