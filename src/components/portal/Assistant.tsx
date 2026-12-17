import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  MessageSquare,
  Pencil,
  Plus,
  SendHorizontal,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { askAssistant } from "@/lib/portal.functions";
import { sendSavedAssistantMessage } from "@/lib/saved-chat.functions";
import { contentQuery } from "@/lib/content";
import { getSupabase } from "@/lib/supabase";
import { toast } from "sonner";

type Photo = { id: string; thumbnail: string; foreign_landing_url: string; creator?: string };
type Msg = {
  role: "user" | "model";
  text: string;
  services?: { slug: string; name: string }[];
  photos?: Photo[];
  failed?: boolean;
  limitReached?: boolean;
  unconfigured?: boolean;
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

export function AssistantChat({
  serviceSlug,
  authenticatedAccessToken,
  embedded = false,
}: {
  serviceSlug?: string;
  authenticatedAccessToken?: string;
  embedded?: boolean;
}) {
  const { data } = useSuspenseQuery(contentQuery);
  const service = data.services.find((item) => item.slug === serviceSlug);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [guestSessionId, setGuestSessionId] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const publicComposer = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (service && !messages.length)
      setText((current) => current || `Tell me about ${service.name}`);
  }, [messages.length, service]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("hm-guest-chat-session");
      const sessionId = saved || crypto.randomUUID();
      if (!saved) window.localStorage.setItem("hm-guest-chat-session", sessionId);
      setGuestSessionId(sessionId);
    } catch {
      setGuestSessionId(crypto.randomUUID());
    }
  }, []);

  useEffect(() => {
    if (messages.length) end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => {
    const element = publicComposer.current;
    if (!element) return;
    element.style.height = "0px";
    element.style.height = `${Math.min(element.scrollHeight, 128)}px`;
  }, [text]);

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
          serviceSlug: service?.slug,
          guestSessionId,
          ...(authenticatedAccessToken ? { accessToken: authenticatedAccessToken } : {}),
          messages: next
            .filter((m) => !m.failed)
            .slice(-9)
            .map((m) => ({ role: m.role, text: m.text.slice(0, 800) })),
        },
      });
      if (r.limitReached || r.unconfigured) {
        setMessages([
          ...next,
          {
            role: "model",
            text: r.reply,
            limitReached: r.limitReached,
            unconfigured: r.unconfigured,
          },
        ]);
        setBusy(false);
        return;
      }
      const photos = r.imageQuery ? await findPhotos(r.imageQuery) : [];
      const streamed: Msg = { role: "model", text: "", services: r.services, photos };
      setMessages([...next, streamed]);
      let index = 0;
      const timer = window.setInterval(() => {
        index = Math.min(r.reply.length, index + 12);
        setMessages((current) => [
          ...current.slice(0, -1),
          { ...streamed, text: r.reply.slice(0, index) },
        ]);
        if (index >= r.reply.length) {
          window.clearInterval(timer);
          setBusy(false);
        }
      }, 18);
      return;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong. Please try again.";
      setMessages([...next, { role: "model", text: msg, failed: true }]);
    }
    setBusy(false);
  }

  return (
    <div
      className={`mx-auto flex max-w-3xl flex-col px-4 pb-6 ${
        embedded ? "min-h-[30rem] pt-4" : "min-h-[calc(100vh-4rem)] pt-12"
      }`}
    >
      <h1 className="text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
        {embedded ? "Ask about services." : "Tell me what you're building."}
      </h1>
      <p className="mt-3 max-w-xl text-muted-foreground">
        {embedded
          ? "Get help choosing a service or package. Confirm scope and pricing with Haider before you make a decision."
          : "Describe your business or idea and I'll point you to the right services, with a few reference photos for the look. I'm an AI, so confirm details with Haider. Messages are processed by Google's AI, so don't share anything private."}
      </p>
      {service && (
        <p className="mt-4 w-fit rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          About this service: <span className="font-semibold">{service.name}</span>
        </p>
      )}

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
              {m.limitReached && (
                <Link to="/app" className="mt-2 inline-block text-primary underline">
                  Sign in or create an account to continue
                </Link>
              )}
              {m.unconfigured && (
                <p className="mt-2 text-xs text-muted-foreground">
                  The site owner needs to configure the server-side AI key.
                </p>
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
        {busy && !messages.some((message) => message.role === "model" && message.text === "") && (
          <div className="space-y-2" role="status" aria-label="Thinking">
            <div className="h-3 w-48 animate-pulse rounded bg-muted" />
            <div className="h-3 w-72 max-w-full animate-pulse rounded bg-muted" />
          </div>
        )}
        <div ref={end} />
      </div>

      <form
        className="sticky bottom-0 mt-8 grid gap-2 bg-background py-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <label htmlFor="public-assistant-message" className="text-xs font-medium">
          Message
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="public-assistant-message"
            ref={publicComposer}
            className="min-h-12 max-h-32 min-w-0 flex-1 resize-none overflow-y-auto rounded-md border border-input bg-card px-4 py-3 leading-6"
            placeholder="I run a coffee shop…"
            maxLength={800}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (text.trim() && !busy) void send(text);
              }
            }}
          />
          <button
            className="press inline-flex h-12 items-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            disabled={busy || !text.trim() || !guestSessionId}
          >
            Send <SendHorizontal className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </form>
    </div>
  );
}

type SavedConversation = { id: string; title: string; updated_at: string };
type SavedMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

export function PersistentAssistantChat({
  userId,
  accessToken,
}: {
  userId: string;
  accessToken: string;
}) {
  const sb = getSupabase()!;
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [renamingId, setRenamingId] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [deleteId, setDeleteId] = useState("");
  const [streamedReply, setStreamedReply] = useState("");
  const [streamedServices, setStreamedServices] = useState<{ slug: string; name: string }[]>([]);
  const [streamedPhotos, setStreamedPhotos] = useState<Photo[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);

  const conversations = useQuery({
    queryKey: ["assistant-conversations", userId],
    queryFn: async () => {
      const { data, error } = await sb
        .from("assistant_conversations")
        .select("id,title,updated_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SavedConversation[];
    },
  });
  const messages = useQuery({
    queryKey: ["assistant-messages", userId, selectedId],
    enabled: Boolean(selectedId),
    queryFn: async () => {
      const { data, error } = await sb
        .from("assistant_messages")
        .select("id,role,content,created_at")
        .eq("conversation_id", selectedId)
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as SavedMessage[];
    },
  });

  useEffect(() => {
    if (!selectedId && conversations.data?.length) setSelectedId(conversations.data[0]!.id);
  }, [conversations.data, selectedId]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages.data, busy]);
  useEffect(() => {
    const element = draftRef.current;
    if (!element) return;
    element.style.height = "0px";
    element.style.height = `${Math.min(element.scrollHeight, 128)}px`;
  }, [draft]);

  async function createConversation() {
    const { data, error } = await sb
      .from("assistant_conversations")
      .insert({ user_id: userId, title: "New chat" })
      .select("id,title,updated_at")
      .single();
    if (error) {
      toast.error("A new conversation couldn't be created.");
      return "";
    }
    await queryClient.invalidateQueries({ queryKey: ["assistant-conversations", userId] });
    setSelectedId(data.id);
    setListOpen(false);
    return data.id as string;
  }

  async function send(raw: string) {
    const message = raw.trim();
    if (!message || busy) return;
    setBusy(true);
    setDraft("");
    setStreamedReply("");
    setStreamedServices([]);
    setStreamedPhotos([]);
    try {
      const conversationId = selectedId || (await createConversation());
      if (!conversationId) return;
      const result = await sendSavedAssistantMessage({
        data: { accessToken, conversationId, message },
      });
      const photos = result.imageQuery ? await findPhotos(result.imageQuery) : [];
      setStreamedServices(result.services);
      setStreamedPhotos(photos);
      let index = 0;
      const timer = window.setInterval(() => {
        index = Math.min(result.reply.length, index + 12);
        setStreamedReply(result.reply.slice(0, index));
        if (index >= result.reply.length) {
          window.clearInterval(timer);
          setBusy(false);
        }
      }, 18);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["assistant-messages", userId, conversationId],
        }),
        queryClient.invalidateQueries({ queryKey: ["assistant-conversations", userId] }),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The assistant couldn't reply.");
      setBusy(false);
      const failedId = selectedId;
      if (failedId) {
        await queryClient.invalidateQueries({
          queryKey: ["assistant-messages", userId, failedId],
        });
      }
    }
  }

  async function renameConversation(id: string) {
    const title = renameValue.trim().slice(0, 120);
    if (!title) {
      toast.error("Enter a conversation name.");
      return;
    }
    const { error } = await sb
      .from("assistant_conversations")
      .update({ title })
      .eq("id", id)
      .eq("user_id", userId);
    if (error) {
      toast.error("The conversation couldn't be renamed.");
      return;
    }
    setRenamingId("");
    await queryClient.invalidateQueries({ queryKey: ["assistant-conversations", userId] });
  }

  async function deleteConversation(id: string) {
    const { error } = await sb
      .from("assistant_conversations")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) {
      toast.error("The conversation couldn't be deleted.");
      return;
    }
    if (selectedId === id) setSelectedId("");
    setDeleteId("");
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["assistant-conversations", userId] }),
      queryClient.invalidateQueries({ queryKey: ["assistant-messages", userId, id] }),
    ]);
  }

  return (
    <section className="grid h-full min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] md:grid-cols-[15rem_minmax(0,1fr)] md:grid-rows-1">
      <header className="flex items-center justify-between border-b border-border px-4 py-2 md:hidden">
        <button
          type="button"
          className="text-sm font-medium"
          aria-expanded={listOpen}
          onClick={() => setListOpen((open) => !open)}
        >
          Conversations
        </button>
        <button
          type="button"
          onClick={() => void createConversation()}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm font-medium"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New chat
        </button>
      </header>
      <aside
        className={`min-h-0 flex-col border-r border-border bg-card/30 md:flex ${
          listOpen ? "flex max-h-52 overflow-y-auto" : "hidden"
        }`}
        aria-label="Saved conversations"
      >
        <div className="hidden items-center justify-between border-b border-border p-3 md:flex">
          <h2 className="text-sm font-semibold">Conversations</h2>
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-secondary"
            aria-label="New chat"
            onClick={() => void createConversation()}
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {conversations.isError && (
          <p className="p-3 text-sm text-destructive">Conversations couldn't be loaded.</p>
        )}
        {conversations.isLoading && (
          <p className="p-3 text-sm text-muted-foreground">Loading chats…</p>
        )}
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
          {(conversations.data ?? []).map((conversation) => (
            <li key={conversation.id} className="min-w-0">
              {renamingId === conversation.id ? (
                <form
                  className="grid gap-2 rounded-md border border-input p-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void renameConversation(conversation.id);
                  }}
                >
                  <label className="grid gap-1 text-xs font-medium">
                    Conversation name
                    <input
                      autoFocus
                      maxLength={120}
                      className="h-9 min-w-0 rounded-md border border-input bg-background px-2 text-sm"
                      value={renameValue}
                      onChange={(event) => setRenameValue(event.target.value)}
                    />
                  </label>
                  <div className="flex gap-2">
                    <button className="text-xs font-semibold text-primary">Save</button>
                    <button
                      type="button"
                      className="text-xs text-muted-foreground"
                      onClick={() => setRenamingId("")}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : deleteId === conversation.id ? (
                <div className="rounded-md border border-destructive/40 p-2 text-xs">
                  <p>Delete this conversation?</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      className="font-semibold text-destructive"
                      onClick={() => void deleteConversation(conversation.id)}
                    >
                      Delete
                    </button>
                    <button type="button" onClick={() => setDeleteId("")}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`group flex min-h-10 items-center rounded-md ${
                    selectedId === conversation.id ? "bg-secondary" : "hover:bg-secondary/70"
                  }`}
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left text-sm"
                    onClick={() => {
                      setSelectedId(conversation.id);
                      setListOpen(false);
                    }}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="truncate">{conversation.title}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Rename ${conversation.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setRenamingId(conversation.id);
                      setRenameValue(conversation.title);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${conversation.title}`}
                    className="mr-1 flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-destructive"
                    onClick={() => setDeleteId(conversation.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-col">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 sm:px-7">
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col py-6">
            {!selectedId && (
              <div className="m-auto max-w-lg text-center">
                <h2 className="text-xl font-semibold">Your project assistant</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Ask about your orders and roadmap. Replies use only information linked to your
                  account.
                </p>
                <button
                  type="button"
                  className="mt-5 inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
                  onClick={() => void createConversation()}
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  New chat
                </button>
              </div>
            )}
            {messages.isError && (
              <p className="text-sm text-destructive">Messages couldn't be loaded.</p>
            )}
            {(messages.data ?? []).map((message) => (
              <article
                key={message.id}
                className={`mb-5 max-w-[88%] whitespace-pre-wrap text-sm leading-6 ${
                  message.role === "user"
                    ? "ml-auto rounded-md bg-secondary px-4 py-3"
                    : "mr-auto py-2"
                }`}
              >
                {message.content}
              </article>
            ))}
            {busy && (
              streamedReply ? (
                <article className="mr-auto mb-5 max-w-[88%] whitespace-pre-wrap text-sm leading-6">
                  {streamedReply}
                  {streamedServices.length > 0 && (
                    <ul className="mt-4 divide-y divide-border border-y border-border">
                      {streamedServices.map((service) => (
                        <li key={service.slug}>
                          <Link
                            to="/services/$slug"
                            params={{ slug: service.slug }}
                            className="flex items-center justify-between py-3 font-semibold text-primary"
                          >
                            {service.name}
                            <ArrowRight className="h-4 w-4" aria-hidden />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  {streamedPhotos.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {streamedPhotos.map((photo) => (
                        <a
                          key={photo.id}
                          href={photo.foreign_landing_url}
                          target="_blank"
                          rel="noreferrer"
                          title={photo.creator ?? "Source"}
                        >
                          <img
                            src={photo.thumbnail}
                            alt="Reference photo"
                            loading="lazy"
                            className="aspect-[4/3] w-full rounded-md object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </article>
              ) : (
                <div className="mb-4 space-y-2" role="status" aria-label="Thinking">
                  <div className="h-3 w-48 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-72 max-w-full animate-pulse rounded bg-muted" />
                </div>
              )
            )}
            <div ref={end} />
          </div>
        </div>
        <form
          className="shrink-0 border-t border-border bg-background px-4 py-3 sm:px-7"
          onSubmit={(event) => {
            event.preventDefault();
            void send(draft);
          }}
        >
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <label className="block pb-1 text-xs font-medium" htmlFor="saved-assistant-message">
              Message
            </label>
            <textarea
              id="saved-assistant-message"
              ref={draftRef}
              className="min-h-11 max-h-32 min-w-0 flex-1 resize-none overflow-y-auto rounded-md border border-input bg-card px-3 py-2.5 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Ask about your project…"
              maxLength={4000}
              rows={1}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  if (draft.trim() && !busy) void send(draft);
                }
              }}
            />
            <button
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              disabled={busy || !draft.trim()}
            >
              <SendHorizontal className="h-4 w-4" aria-hidden />
              <span className="sr-only sm:not-sr-only">Send</span>
            </button>
          </div>
          <p className="mx-auto mt-2 max-w-3xl text-xs text-muted-foreground">
            Chat history is saved to your account. Don’t include passwords or payment-card details.
          </p>
        </form>
      </div>
    </section>
  );
}
