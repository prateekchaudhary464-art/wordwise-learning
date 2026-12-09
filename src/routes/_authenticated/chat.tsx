import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AchievementPopup } from "@/components/AchievementPopup";
import { MynahMascot } from "@/components/MynahMascot";
import { supabase } from "@/integrations/supabase/client";
import { getLatestSession } from "@/lib/session";
import { isBlankMessage } from "@/lib/practice";
import { notifyProgress } from "@/lib/gamification";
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
type Cheer = { title: string; subtitle: string };

const TACTILE =
  "rounded-2xl border-2 border-b-4 border-black/15 active:border-b-2 active:translate-y-0.5 transition-all";
const CARD =
  "card-paper rounded-2xl border-2 border-b-4 shadow-[0_4px_0_0_rgba(120,80,40,0.12),0_12px_24px_-10px_rgba(120,80,40,0.3)]";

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
  const [cheer, setCheer] = useState<Cheer | null>(null);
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
    if (isBlankMessage(text)) {
      setError("Please type a sentence first.");
      return;
    }
    if (!session) return;
    setError(null);
    const message = text.trim();
    const lower = message.toLowerCase();
    const used = words.filter((w) => lower.includes(w.word.split(" ")[0]!.toLowerCase()));
    const target = used[0] ?? words[0];
    setMsgs((m) => [...m, { from: "me", text: message }]);
    setText("");
    setBusy(true);
    setCheer(
      used.length > 0
        ? { title: "Shabaash! Word used", subtitle: "You practiced a hint word in a sentence." }
        : { title: "Nice try! Keep writing", subtitle: "Try using a hint word next time." },
    );
    if (target) {
      const { error: e } = await supabase.from("attempts").insert({
        session_id: session.id, vocabulary_id: target.id, answer: message, correct: used.length > 0,
      });
      if (e) {
        toast.error(e.message);
      } else {
        notifyProgress();
      }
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
          <Badge
            className={cn(
              "rounded-full border-2 px-4 py-1.5 text-sm font-bold shadow-md",
              live ? "border-green-700/40 bg-success text-success-foreground" : "border-orange-700/30 bg-accent text-accent-foreground",
            )}
          >
            {live ? "AI Tutor (Live API)" : "AI Tutor (Labelled Mock)"}
          </Badge>
        )}
      </div>
      <div className="mt-4">
        <p className="text-sm text-muted-foreground">Word hints — click to add:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {words.map((w) => (
            <button key={w.id} title={w.meaning} onClick={() => setText((t) => (t ? `${t} ` : "") + w.word.split(" (")[0])}
              className="rounded-full border-2 border-b-4 border-border bg-card px-3 py-1 text-sm transition-all hover:border-primary hover:text-primary active:translate-y-0.5 active:border-b-2">
              {w.word}
            </button>
          ))}
        </div>
      </div>
      <div className={`mt-6 ${CARD} flex h-80 flex-col gap-3 overflow-y-auto p-4`}>
        {msgs.length === 0 && <p className="m-auto text-muted-foreground">Write a sentence using a hint word.</p>}
        {msgs.map((m, k) => (
          <div key={k} className={cn("flex shrink-0 items-end gap-2", m.from === "me" ? "justify-end" : "justify-start")}>
            {m.from === "tutor" && <MynahMascot size="sm" mood="happy" />}
            <div
              className={cn(
                "max-w-[80%] rounded-2xl border-2 border-b-4 px-4 py-2",
                m.from === "me"
                  ? "border-black/15 bg-primary text-primary-foreground"
                  : "border-black/10 bg-secondary",
              )}
            >
              {m.text}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex shrink-0 items-end gap-2">
            <MynahMascot size="sm" mood="thinking" />
            <div className="rounded-2xl border-2 border-b-4 border-black/10 bg-secondary px-4 py-2 text-muted-foreground">
              Tutor is thinking…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div className="mt-3 grid gap-2">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your sentence…" aria-invalid={!!error}
          className="rounded-2xl border-2"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button onClick={send} disabled={busy} className={`justify-self-end ${TACTILE}`}>Send</Button>
      </div>

      <AchievementPopup
        open={cheer !== null}
        variant="corner"
        title={cheer?.title ?? ""}
        subtitle={cheer?.subtitle ?? ""}
        onClose={() => setCheer(null)}
      />
    </section>
  );
}
