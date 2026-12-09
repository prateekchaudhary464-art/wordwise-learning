import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { AchievementPopup } from "@/components/AchievementPopup";
import { MynahMascot } from "@/components/MynahMascot";
import { supabase } from "@/integrations/supabase/client";
import { getLatestSession } from "@/lib/session";
import { SPEECH_LANG, type Language } from "@/lib/practice";
import { notifyProgress } from "@/lib/gamification";
import { NoSession } from "@/components/NoSession";

export const Route = createFileRoute("/_authenticated/flashcards")({
  head: () => ({
    meta: [
      { title: "Flashcards — AI Language Learning Companion" },
      { name: "description", content: "Flip through beginner flashcards, listen to each word and track what you know." },
      { property: "og:title", content: "Flashcards — AI Language Learning Companion" },
      { property: "og:description", content: "Flip through beginner flashcards, listen to each word and track what you know." },
    ],
  }),
  component: Flashcards,
});

type Card = { id: string; word: string; meaning: string; example: string; language: string };

const TACTILE =
  "rounded-2xl border-2 border-b-4 border-black/15 active:border-b-2 active:translate-y-0.5 transition-all";
const CARD =
  "card-paper rounded-2xl border-2 border-b-4 shadow-[0_4px_0_0_rgba(120,80,40,0.12),0_12px_24px_-10px_rgba(120,80,40,0.3)]";
const CHEERS = ["Shabaash!", "Zabardast!", "Wah, kya baat!", "Bahut badhiya!"];

function Flashcards() {
  const [session, setSession] = useState<{ id: string; language: string } | null | undefined>(undefined);
  const [cards, setCards] = useState<Card[]>([]);
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [knew, setKnew] = useState(0);
  const [cornerOpen, setCornerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await getLatestSession();
      setSession(s);
      if (!s) return;
      const { data, error } = await supabase.from("vocabulary").select("*").eq("language", s.language);
      if (error) toast.error(error.message);
      setCards(data ?? []);
    })();
  }, []);

  if (session === undefined) return <p className="text-muted-foreground">Loading…</p>;
  if (session === null) return <NoSession />;

  const card = cards[i];
  const done = i >= cards.length && cards.length > 0;
  const completedPct = cards.length > 0 ? Math.round((Math.min(i, cards.length) / cards.length) * 100) : 0;
  const cheer = CHEERS[Math.max(0, knew - 1) % CHEERS.length] ?? "Shabaash!";
  const coachLine = revealed ? "Did you know it? Be honest!" : "Try to recall the meaning first…";

  function listen() {
    if (!card || typeof window === "undefined" || !window.speechSynthesis) {
      toast.error("Voice isn't supported in this browser.");
      return;
    }
    const u = new SpeechSynthesisUtterance(card.word.split(" (")[0]);
    u.lang = SPEECH_LANG[session!.language as Language] ?? "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  async function answer(correct: boolean) {
    if (!card || !session) return;
    setBusy(true);
    const { error } = await supabase.from("attempts").insert({
      session_id: session.id, vocabulary_id: card.id, answer: correct ? "I Knew It" : "Need Practice", correct,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const next = i + 1;
    const knewNow = knew + (correct ? 1 : 0);
    setRevealed(false);
    setI(next);
    setKnew(knewNow);
    notifyProgress();
    if (next >= cards.length) {
      setCornerOpen(false);
      setModalOpen(true);
    } else if (correct) {
      setCornerOpen(true);
    }
  }

  function restart() {
    setI(0);
    setKnew(0);
    setRevealed(false);
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="flex items-baseline justify-between">
        <h1 className="text-3xl font-extrabold">{session.language} flashcards</h1>
        <span className="text-sm text-muted-foreground">{Math.min(i + 1, cards.length)} / {cards.length}</span>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-semibold">Deck progress</span>
          <span className="text-muted-foreground">{Math.min(i, cards.length)} / {cards.length} completed</span>
        </div>
        <Progress value={completedPct} className="mt-2 h-3" />
      </div>

      {done ? (
        <div className={`mt-6 ${CARD} p-8 text-center`}>
          <div className="flex justify-center">
            <MynahMascot mood="celebrate" size="md" />
          </div>
          <h2 className="mt-2 text-2xl font-bold">Deck complete 🎉</h2>
          <Button className={`mt-4 ${TACTILE}`} onClick={restart}>Practice again</Button>
        </div>
      ) : card ? (
        <>
          <div className="mt-4 flex items-center gap-2">
            <MynahMascot mood="thinking" size="sm" />
            <p className="rounded-2xl border-2 border-b-4 border-teal-700/20 bg-white px-3 py-1.5 text-sm font-semibold text-teal-900">
              {coachLine}
            </p>
          </div>
          <div className={`mt-3 ${CARD} p-8`}>
            <div className="flex items-start justify-between gap-4">
              <p className="font-display text-4xl font-bold text-primary">{card.word}</p>
              <Button variant="outline" size="sm" className={TACTILE} onClick={listen}><Volume2 /> Listen</Button>
            </div>
            {revealed ? (
              <div className="mt-6 rounded-2xl border-2 border-b-4 border-black/10 bg-secondary p-4">
                <p className="font-semibold">{card.meaning}</p>
                <p className="mt-1 text-sm text-muted-foreground italic">{card.example}</p>
              </div>
            ) : (
              <Button variant="warm" className={`mt-6 ${TACTILE}`} onClick={() => setRevealed(true)}>Reveal meaning</Button>
            )}
            <div className="mt-8 grid grid-cols-2 gap-3">
              <Button variant="success" size="lg" className={TACTILE} disabled={busy} onClick={() => answer(true)}>I Knew It</Button>
              <Button variant="destructive" size="lg" className={TACTILE} disabled={busy} onClick={() => answer(false)}>Need Practice</Button>
            </div>
          </div>
        </>
      ) : (
        <p className="mt-6 text-muted-foreground">No cards for this language.</p>
      )}

      <AchievementPopup
        open={cornerOpen}
        variant="corner"
        title={`${cheer} +1 Card`}
        subtitle={`${knew} ${knew === 1 ? "word" : "words"} mastered this round`}
        onClose={() => setCornerOpen(false)}
      />
      <AchievementPopup
        open={modalOpen}
        variant="modal"
        badge="🎉 Deck Complete!"
        title="Shabaash, deck finished!"
        subtitle={`You knew ${knew} of ${cards.length} cards. Keep the momentum going.`}
        onClose={() => setModalOpen(false)}
      />
    </section>
  );
}
