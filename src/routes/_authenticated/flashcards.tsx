import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getLatestSession } from "@/lib/session";
import { SPEECH_LANG, type Language } from "@/lib/practice";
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

function Flashcards() {
  const [session, setSession] = useState<{ id: string; language: string } | null | undefined>(undefined);
  const [cards, setCards] = useState<Card[]>([]);
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);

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
    setRevealed(false);
    setI((n) => n + 1);
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="flex items-baseline justify-between">
        <h1 className="text-3xl font-extrabold">{session.language} flashcards</h1>
        <span className="text-sm text-muted-foreground">{Math.min(i + 1, cards.length)} / {cards.length}</span>
      </div>
      {done ? (
        <div className="mt-6 card-paper p-8 text-center">
          <h2 className="text-2xl font-bold">Deck complete 🎉</h2>
          <Button className="mt-4" onClick={() => setI(0)}>Practice again</Button>
        </div>
      ) : card ? (
        <div className="mt-6 card-paper p-8">
          <div className="flex items-start justify-between gap-4">
            <p className="font-display text-4xl font-bold text-primary">{card.word}</p>
            <Button variant="outline" size="sm" onClick={listen}><Volume2 /> Listen</Button>
          </div>
          {revealed ? (
            <div className="mt-6 rounded-xl bg-secondary p-4">
              <p className="font-semibold">{card.meaning}</p>
              <p className="mt-1 text-sm text-muted-foreground italic">{card.example}</p>
            </div>
          ) : (
            <Button variant="warm" className="mt-6" onClick={() => setRevealed(true)}>Reveal meaning</Button>
          )}
          <div className="mt-8 grid grid-cols-2 gap-3">
            <Button variant="success" size="lg" disabled={busy} onClick={() => answer(true)}>I Knew It</Button>
            <Button variant="destructive" size="lg" disabled={busy} onClick={() => answer(false)}>Need Practice</Button>
          </div>
        </div>
      ) : (
        <p className="mt-6 text-muted-foreground">No cards for this language.</p>
      )}
    </section>
  );
}
