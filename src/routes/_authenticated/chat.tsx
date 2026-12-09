import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { getLatestSession } from "@/lib/session";
import { isBlankMessage } from "@/lib/practice";
import { getTutorMode, tutorReply } from "@/lib/tutor.functions";
import { NoSession } from "@/components/NoSession";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({
    meta: [
      { title: "Practice Chat — AI Language Learning Companion" },
      { name: "description", content: "Write sentences with your session's words and get feedback from an AI tutor." },
      { property: "og:title", content: "Practice Chat — AI Language Learning Companion" },
      { property: "og:description", content: "Write sentences with your session's words and get feedback from an AI tutor." },
    ],
  }),
  component: Chat,
});

type Word = { id: string; word: string; meaning: string };
type Msg = { from: "me" | "tutor"; text: string };

function Chat() {
  const modeFn = useServerFn(getTutorMode);
  const replyFn = useServerFn(tutorReply);
  const [session, setSession] = useState<{ id: string; language: string } | null | undefined>(undefined);
  const [words, setWords] = useState<Word[]>([]);
  const [live, setLive] = useState<boolean | null>(null);
  const [text, setText] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    modeFn().then((m) => setLive(m.live)).catch(() => setLive(false));
    (async () => {
      const s = await getLatestSession();
      setSession(s);
      if (!s) return;
      const { data } = await supabase.from("vocabulary").select("id, word, meaning").eq("language", s.language);
      setWords(data ?? []);
    })();
  }, [modeFn]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  if (session === undefined) return <p className="text-muted-foreground">Loading…</p>;
  if (session === null) return <NoSession />;

  async function send() {
    if (isBlankMessage(text)) return setError("Please type a sentence first.");
    if (!session) return;
    setError(null);
    const message = text.trim();
    const lower = message.toLowerCase();
    const used = words.filter((w) => lower.includes(w.word.split(" ")[0]!.toLowerCase()));
    const target = used[0] ?? words[0];
    setMsgs((m) => [...m, { from: "me", text: message }]);
    setText("");
    setBusy(true);
    if (target) {
      const { error: e } = await supabase.from("attempts").insert({
        session_id: session.id, vocabulary_id: target.id, answer: message, correct: used.length > 0,
      });
      if (e) toast.error(e.message);
    }
    try {
      const r = await replyFn({ data: { message, language: session.language, hints: words.map(({ word, meaning }) => ({ word, meaning })) } });
      setLive(r.live);
      setMsgs((m) => [...m, { from: "tutor", text: r.reply }]);
    } catch {
      toast.error("The tutor couldn't reply. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-extrabold">{session.language} practice chat</h1>
        {live !== null && (
          <Badge className={cn("text-sm", live ? "bg-success text-success-foreground" : "bg-accent text-accent-foreground")}>
            {live ? "AI Tutor (Live API)" : "AI Tutor (Labelled Mock)"}
          </Badge>
        )}
      </div>
      <div className="mt-4">
        <p className="text-sm text-muted-foreground">Word hints — click to add:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {words.map((w) => (
            <button key={w.id} title={w.meaning} onClick={() => setText((t) => (t ? `${t} ` : "") + w.word.split(" (")[0])}
              className="rounded-full border border-border bg-card px-3 py-1 text-sm hover:border-primary hover:text-primary">
              {w.word}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-6 card-paper flex h-80 flex-col gap-3 overflow-y-auto p-4">
        {msgs.length === 0 && <p className="m-auto text-muted-foreground">Write a sentence using a hint word.</p>}
        {msgs.map((m, k) => (
          <div key={k} className={cn("max-w-[80%] rounded-2xl px-4 py-2", m.from === "me" ? "self-end bg-primary text-primary-foreground" : "self-start bg-secondary")}>
            {m.text}
          </div>
        ))}
        {busy && <div className="self-start rounded-2xl bg-secondary px-4 py-2 text-muted-foreground">Tutor is thinking…</div>}
        <div ref={endRef} />
      </div>
      <div className="mt-3 grid gap-2">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your sentence…" aria-invalid={!!error}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button onClick={send} disabled={busy} className="justify-self-end">Send</Button>
      </div>
    </section>
  );
}
