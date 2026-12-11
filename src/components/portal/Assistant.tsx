import { Link } from "@tanstack/react-router";
import { ArrowRight, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { askAssistant } from "@/lib/portal.functions";

type Photo = { id: string; thumbnail: string; foreign_landing_url: string; creator?: string };
type Msg = {
  role: "user" | "model";
  text: string;
  services?: { slug: string; name: string }[];
  photos?: Photo[];
  failed?: boolean;
};

const STARTERS = [
  "I run a coffee shop and want a website",
  "I sell clothes on Instagram and need a store",
  "Can you check if my website is secure?",
  "I want to learn Python from scratch",
];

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

export function AssistantChat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length) end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, busy]);

  async function send(raw: string) {
    const q = raw.trim();
    if (!q || busy) return;
    const next: Msg[] = [...messages, { role: "user", text: q }];
    setMessages(next);
    setText("");
    setBusy(true);
    try {
      const r = await askAssistant({
        data: {
          messages: next.filter((m) => !m.failed).slice(-9).map((m) => ({ role: m.role, text: m.text.slice(0, 800) })),
        },
      });
      const photos = r.imageQuery ? await findPhotos(r.imageQuery) : [];
      setMessages([...next, { role: "model", text: r.reply, services: r.services, photos }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong. Please try again.";
      setMessages([...next, { role: "model", text: msg, failed: true }]);
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl flex-col px-4 pb-6 pt-12">
      <h1 className="text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
        Tell me what you're building.
      </h1>
      <p className="mt-3 max-w-xl text-muted-foreground">
        Describe your business or idea and I'll point you to the right services, with a few
        reference photos for the look. I'm an AI, so confirm details with Haider. Messages are
        processed by Google's AI, so don't share anything private.
      </p>

      {messages.length === 0 && (
        <ul className="mt-8 flex flex-wrap gap-2" aria-label="Ways to start">
          {STARTERS.map((s) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => void send(s)}
                className="press rounded-md border border-input px-3 py-2 text-left text-sm hover:border-primary"
              >
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 flex-1 space-y-6" aria-live="polite">
        {messages.map((m, i) =>
          m.role === "user" ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] rounded-lg bg-accent px-4 py-3">
              {m.text}
            </p>
          ) : (
            <div key={i} className="max-w-[92%]">
              <p className="whitespace-pre-line">{m.text}</p>
              {m.failed && (
                <Link to="/contact" className="mt-2 inline-block text-primary underline">
                  Send your question to Haider instead
                </Link>
              )}
              {!!m.services?.length && (
                <ul className="mt-4 border-t border-border">
                  {m.services.map((s) => (
                    <li key={s.slug} className="border-b border-border">
                      <Link
                        to="/services/$slug"
                        params={{ slug: s.slug }}
                        className="nudge flex items-center justify-between py-3 font-semibold text-primary"
                      >
                        {s.name}
                        <ArrowRight className="nudge-arrow h-4 w-4" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {!!m.photos?.length && (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {m.photos.map((p) => (
                      <a
                        key={p.id}
                        href={p.foreign_landing_url}
                        target="_blank"
                        rel="noreferrer"
                        title={p.creator ?? "Source"}
                      >
                        <img
                          src={p.thumbnail}
                          alt="Reference photo"
                          loading="lazy"
                          className="aspect-[4/3] w-full rounded-md object-cover"
                        />
                      </a>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Mood references from Openverse, not my work. Tap a photo for its credit.
                  </p>
                </>
              )}
            </div>
          ),
        )}
        {busy && <p className="text-muted-foreground">Thinking…</p>}
        <div ref={end} />
      </div>

      <form
        className="sticky bottom-0 mt-8 flex gap-2 bg-background py-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <input
          className="h-12 min-w-0 flex-1 rounded-md border border-input bg-card px-4"
          aria-label="Your message"
          placeholder="I run a coffee shop…"
          maxLength={800}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          className="press inline-flex h-12 items-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-50"
          disabled={busy || !text.trim()}
        >
          Send <SendHorizontal className="h-4 w-4" aria-hidden />
        </button>
      </form>
    </div>
  );
}
