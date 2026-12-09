import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Mic, RotateCw, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { AchievementPopup } from "@/components/AchievementPopup";
import { MynahMascot } from "@/components/MynahMascot";
import { supabase } from "@/integrations/supabase/client";
import { getLatestSession } from "@/lib/session";
import { DAILY_GOAL_MAX, SPEECH_LANG, clampDailyGoal, type Language } from "@/lib/practice";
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
type DeckCard = Card & { isNew: boolean };
type Cheer = { title: string; subtitle: string };
type MimicResult = { cardId: string; transcript: string; ok: boolean };
type PastAttempt = { vocabulary_id: string; correct: boolean; started_at: string };

const TACTILE =
  "rounded-2xl border-2 border-b-4 border-black/15 dark:border-white/15 active:border-b-2 active:translate-y-0.5 transition-all";
const CARD =
  "card-paper rounded-2xl border-2 border-b-4 shadow-[0_4px_0_0_rgba(120,80,40,0.12),0_12px_24px_-10px_rgba(120,80,40,0.3)]";
const FACE =
  "absolute inset-0 flex flex-col overflow-y-auto p-6 sm:p-8 [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";
const CHEERS = ["Shabaash!", "Zabardast!", "Wah, kya baat!", "Bahut badhiya!"];

const RECOGNITION_LANG: Record<string, string> = {
  Hindi: "hi-IN",
  English: "en-US",
  Spanish: "es-ES",
  French: "fr-FR",
};

// ---------------------------------------------------------------------------
// Minimal speech recognition typings (the browser API is not in lib.dom yet)
// ---------------------------------------------------------------------------

interface RecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}
interface RecognitionResultLike {
  readonly length: number;
  [index: number]: RecognitionAlternativeLike | undefined;
}
interface RecognitionEventLike {
  results: { readonly length: number; [index: number]: RecognitionResultLike | undefined };
}
interface RecognitionErrorEventLike {
  error: string;
}
interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: RecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => RecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// ---------------------------------------------------------------------------
// Pronunciation matching
// ---------------------------------------------------------------------------

/** Lowercase, trim, strip punctuation (and accents for Latin scripts; Devanagari marks are kept). */
function normalizeSpeech(text: string): string {
  const base = text.normalize("NFC").toLowerCase().trim();
  const isDevanagari = /[ऀ-ॿ]/.test(base);
  const folded = isDevanagari ? base : base.normalize("NFD").replace(/\p{M}/gu, "");
  return folded
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function editDistance(a: string, b: string): number {
  const row: number[] = Array.from({ length: b.length + 1 }, (_, k) => k);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const above = row[j] ?? 0;
      const left = row[j - 1] ?? 0;
      row[j] = Math.min(above + 1, left + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = above;
    }
  }
  return row[b.length] ?? 0;
}

/** "नमस्ते (namaste)" -> ["नमस्ते", "namaste"]; "Hola" -> ["Hola"]. */
function targetForms(word: string): string[] {
  const m = word.match(/^(.*?)\s*\((.*)\)\s*$/);
  if (!m) return [word];
  const forms = [m[1] ?? "", m[2] ?? ""].filter((f) => f.trim().length > 0);
  return forms.length > 0 ? forms : [word];
}

function isCloseMatch(transcript: string, candidates: string[]): boolean {
  const heard = normalizeSpeech(transcript);
  if (heard.length === 0) return false;
  return candidates.some((candidate) => {
    const target = normalizeSpeech(candidate);
    if (target.length === 0) return false;
    if (heard === target) return true;
    if (` ${heard} `.includes(` ${target} `)) return true;
    const longest = Math.max(heard.length, target.length);
    return 1 - editDistance(heard, target) / longest >= 0.75;
  });
}

// ---------------------------------------------------------------------------
// Daily deck: seeded shuffle + three priority buckets
// ---------------------------------------------------------------------------

function hashSeed(text: string): number {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sorts by id first so the result never depends on database row order, then shuffles with the seed. */
function seededShuffle<T extends { id: string }>(items: T[], seed: string): T[] {
  const out = [...items].sort((a, b) => a.id.localeCompare(b.id));
  const rand = mulberry32(hashSeed(seed));
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) {
      out[i] = b;
      out[j] = a;
    }
  }
  return out;
}

/**
 * Bucket 1: never attempted. Bucket 2: latest past attempt was wrong.
 * Bucket 3: latest past attempt was right (only used when 1 + 2 do not fill the goal).
 * `past` must only contain attempts from before today, so the deck stays stable all day.
 */
function buildDeck(vocab: Card[], past: PastAttempt[], goal: number, seed: string): DeckCard[] {
  const latest = new Map<string, boolean>();
  const chronological = [...past].sort(
    (a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime(),
  );
  for (const attempt of chronological) {
    latest.set(attempt.vocabulary_id, attempt.correct);
  }

  const fresh: Card[] = [];
  const needPractice: Card[] = [];
  const mastered: Card[] = [];
  for (const word of vocab) {
    const last = latest.get(word.id);
    if (last === undefined) {
      fresh.push(word);
    } else if (last) {
      mastered.push(word);
    } else {
      needPractice.push(word);
    }
  }

  const ordered: DeckCard[] = [
    ...seededShuffle(fresh, `${seed}-fresh`).map((c) => ({ ...c, isNew: true })),
    ...seededShuffle(needPractice, `${seed}-need`).map((c) => ({ ...c, isNew: false })),
    ...seededShuffle(mastered, `${seed}-review`).map((c) => ({ ...c, isNew: false })),
  ];
  // No hardcoded card count: the deck is exactly the daily goal (1-40).
  const target = Math.min(goal, DAILY_GOAL_MAX);
  const deck = ordered.slice(0, target);
  // Fewer words than the goal? Repeat them (freshly shuffled each round) so the deck still reaches the goal.
  for (let round = 1; deck.length > 0 && deck.length < target; round += 1) {
    const again = seededShuffle(ordered.slice(0, target), `${seed}-repeat-${round}`);
    for (const c of again) {
      if (deck.length >= target) break;
      deck.push({ ...c, isNew: false });
    }
  }
  return deck;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

function Flashcards() {
  const [session, setSession] = useState<{ id: string; language: string } | null | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [cards, setCards] = useState<DeckCard[]>([]);
  const [goal, setGoal] = useState(5);
  const [uniqueWords, setUniqueWords] = useState(0);
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [knew, setKnew] = useState(0);
  const [corner, setCorner] = useState<Cheer | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [mimic, setMimic] = useState<MimicResult | null>(null);
  const [micSupported] = useState<boolean>(() => getRecognitionCtor() !== null);
  const recRef = useRef<RecognitionLike | null>(null);

  useEffect(() => {
    (async () => {
      const s = await getLatestSession();
      setSession(s);
      if (!s) {
        setReady(true);
        return;
      }
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id ?? "";
      // UTC day, so the deck changes once a day and never moves on refresh.
      const todayKey = new Date().toISOString().slice(0, 10);

      const [vocabRes, prefRes] = await Promise.all([
        supabase.from("vocabulary").select("*").eq("language", s.language),
        supabase.from("preferences").select("daily_goal").eq("user_id", uid).maybeSingle(),
      ]);
      if (vocabRes.error) {
        toast.error(vocabRes.error.message);
      }
      // Strict single-language filtering: query filter plus a defensive check.
      const vocab: Card[] = (vocabRes.data ?? []).filter((v) => v.language === s.language);
      const dailyGoal = clampDailyGoal(prefRes.data?.daily_goal);
      setGoal(dailyGoal);
      setUniqueWords(vocab.length);

      let past: PastAttempt[] = [];
      if (vocab.length > 0) {
        const { data: rows, error } = await supabase
          .from("attempts")
          .select("vocabulary_id, correct, sessions!inner(started_at)")
          .in("vocabulary_id", vocab.map((v) => v.id))
          .eq("sessions.user_id", uid);
        if (error) {
          toast.error(error.message);
        }
        past = (rows ?? [])
          .map((r) => ({
            vocabulary_id: r.vocabulary_id,
            correct: r.correct === true,
            started_at: r.sessions.started_at,
          }))
          // Only attempts from earlier days shape today's deck, so refreshing mid-session keeps it stable.
          .filter((a) => new Date(a.started_at).toISOString().slice(0, 10) < todayKey);
      }

      setCards(buildDeck(vocab, past, dailyGoal, `${uid}-${s.language}-${todayKey}`));
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    return () => {
      recRef.current?.abort();
    };
  }, []);

  if (session === undefined) return <p className="text-muted-foreground">Loading…</p>;
  if (session === null) return <NoSession />;
  if (!ready) return <p className="text-muted-foreground">Loading…</p>;

  const card = cards[i];
  const done = i >= cards.length && cards.length > 0;
  const completedPct = cards.length > 0 ? Math.round((Math.min(i, cards.length) / cards.length) * 100) : 0;
  const newCount = cards.filter((c) => c.isNew).length;
  const reviewCount = cards.length - newCount;
  const mimicForCard = mimic !== null && card !== undefined && mimic.cardId === card.id ? mimic : null;
  const micTitle = micSupported
    ? "Say the word out loud and Mynah will check it"
    : "Voice mimic works in Chrome/Edge";
  const coachLine = listening
    ? "I'm listening… say the word!"
    : revealed
      ? "Did you know it? Be honest!"
      : "Try to recall the meaning first…";

  const listen = () => {
    if (!card || typeof window === "undefined" || !window.speechSynthesis) {
      toast.error("Voice isn't supported in this browser.");
      return;
    }
    const u = new SpeechSynthesisUtterance(card.word.split(" (")[0]);
    u.lang = SPEECH_LANG[session.language as Language] ?? "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  const startMimic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Ctor = getRecognitionCtor();
    if (!Ctor || !card) {
      toast.error("Voice mimic works in Chrome/Edge.");
      return;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    const rec = new Ctor();
    rec.lang = RECOGNITION_LANG[session.language] ?? "en-US";
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 3;

    const forms = targetForms(card.word);
    const cardId = card.id;

    rec.onresult = (event) => {
      const first = event.results[0];
      if (!first) {
        return;
      }
      const heard: string[] = [];
      for (let k = 0; k < first.length; k += 1) {
        const alt = first[k];
        if (alt) {
          heard.push(alt.transcript);
        }
      }
      if (heard.length === 0) {
        return;
      }
      const matched = heard.find((h) => isCloseMatch(h, forms));
      const ok = matched !== undefined;
      const transcript = (matched ?? heard[0] ?? "").trim();
      setMimic({ cardId, transcript, ok });
      if (ok) {
        setCorner({ title: "Great pronunciation!", subtitle: `Mynah heard "${transcript}".` });
      }
    };
    rec.onerror = (event) => {
      if (event.error === "aborted") {
        return;
      }
      if (event.error === "no-speech") {
        toast.error("Mynah didn't hear anything. Tap the mic and try again.");
        return;
      }
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        toast.error("Microphone access is blocked. Allow it in your browser settings.");
        return;
      }
      toast.error("Voice mimic had a problem. Please try again.");
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
    };

    recRef.current = rec;
    setMimic(null);
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      recRef.current = null;
      toast.error("Couldn't start the microphone. Please try again.");
    }
  };

  const answer = async (correct: boolean) => {
    if (!card) return;
    recRef.current?.abort();
    setListening(false);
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
      setCorner(null);
      setModalOpen(true);
    } else if (correct) {
      const cheer = CHEERS[Math.max(0, knewNow - 1) % CHEERS.length] ?? "Shabaash!";
      setCorner({
        title: `${cheer} +1 Card`,
        subtitle: `${knewNow} ${knewNow === 1 ? "word" : "words"} mastered this round`,
      });
    }
  };

  const restart = () => {
    setI(0);
    setKnew(0);
    setRevealed(false);
    setMimic(null);
  };

  return (
    <section className="mx-auto max-w-xl">
      <div className="flex items-baseline justify-between">
        <h1 className="text-3xl font-extrabold">{session.language} flashcards</h1>
        <span className="text-sm text-muted-foreground">{Math.min(i + 1, cards.length)} / {cards.length}</span>
      </div>

      {cards.length > 0 && (
        <p className="mt-2 inline-flex items-center gap-2 rounded-full border-2 border-b-4 border-teal-700/20 bg-white px-3 py-1 text-xs font-bold text-teal-900 dark:border-teal-400/30 dark:bg-card dark:text-teal-100">
          <span>✨ New Today: {newCount}</span>
          <span aria-hidden="true" className="text-teal-700/40">·</span>
          <span>🔁 Review: {reviewCount}</span>
        </p>
      )}

      {cards.length > 0 && uniqueWords < goal && (
        <p className="mt-2 text-xs text-muted-foreground">
          Only {uniqueWords} {session.language} {uniqueWords === 1 ? "word is" : "words are"} in the database, so some cards repeat to reach your goal of {goal}.
        </p>
      )}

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
            <MynahMascot mood={listening ? "listening" : "thinking"} size="sm" />
            <p className="rounded-2xl border-2 border-b-4 border-teal-700/20 bg-white px-3 py-1.5 text-sm font-semibold text-teal-900 dark:border-teal-400/30 dark:bg-card dark:text-teal-100">
              {coachLine}
            </p>
          </div>

          <div className="mt-3 [perspective:1000px]">
            {/* key={card.id} remounts the card unflipped, so the next word's meaning never flashes during the flip back */}
            <div
              key={card.id}
              onClick={() => setRevealed((r) => !r)}
              className={`relative h-[26rem] w-full cursor-pointer transition-transform duration-500 motion-reduce:transition-none [transform-style:preserve-3d] ${
                revealed ? "[transform:rotateY(180deg)]" : ""
              }`}
            >
              {/* Front face */}
              <div className={`${CARD} ${FACE} ${revealed ? "pointer-events-none" : ""}`} aria-hidden={revealed}>
                <p className="font-display text-5xl font-bold text-primary">{card.word}</p>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className={TACTILE}
                    tabIndex={revealed ? -1 : 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      listen();
                    }}
                  >
                    <Volume2 /> Listen
                  </Button>
                  <span
                    title={micTitle}
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      className={`${TACTILE} ${listening ? "border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-400 dark:bg-teal-950 dark:text-teal-200" : ""}`}
                      disabled={!micSupported}
                      aria-pressed={listening}
                      tabIndex={revealed ? -1 : 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        startMimic();
                      }}
                    >
                      <Mic /> {listening ? "Listening… tap to stop" : "Mynah Mimic"}
                    </Button>
                  </span>
                </div>

                {!micSupported && (
                  <p className="mt-2 text-xs text-muted-foreground">Voice mimic works in Chrome/Edge.</p>
                )}

                {mimicForCard && (
                  <p
                    role="status"
                    className={`mt-4 rounded-2xl border-2 border-b-4 px-3 py-2 text-sm font-semibold ${
                      mimicForCard.ok
                        ? "border-green-600/40 bg-green-100 text-green-900 dark:border-green-500/40 dark:bg-green-950 dark:text-green-200"
                        : "border-amber-500/50 bg-amber-100 text-amber-900 dark:border-amber-400/40 dark:bg-amber-950 dark:text-amber-200"
                    }`}
                  >
                    {mimicForCard.ok
                      ? `Mynah heard: ${mimicForCard.transcript} — Spot on!`
                      : `Mynah heard: ${mimicForCard.transcript} — Listen once more & try again`}
                  </p>
                )}

                <div className="mt-auto pt-6">
                  <Button
                    variant="warm"
                    className={`w-full ${TACTILE}`}
                    tabIndex={revealed ? -1 : 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRevealed(true);
                    }}
                  >
                    <RotateCw /> Flip Card / Reveal
                  </Button>
                  <p className="mt-2 text-center text-xs text-muted-foreground">or tap the card</p>
                </div>
              </div>

              {/* Back face */}
              <div
                className={`${CARD} ${FACE} [transform:rotateY(180deg)] ${revealed ? "" : "pointer-events-none"}`}
                aria-hidden={!revealed}
              >
                <p className="font-display text-3xl font-bold text-primary">{card.word}</p>
                <div className="mt-4 rounded-2xl border-2 border-b-4 border-black/10 bg-secondary p-4">
                  <p className="font-semibold">{card.meaning}</p>
                  <p className="mt-1 text-sm text-muted-foreground italic">{card.example}</p>
                </div>
                <div className="mt-auto grid grid-cols-2 gap-3 pt-6">
                  <Button
                    variant="success"
                    size="lg"
                    className={TACTILE}
                    disabled={busy}
                    tabIndex={revealed ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      answer(true);
                    }}
                  >
                    I Knew It
                  </Button>
                  <Button
                    variant="destructive"
                    size="lg"
                    className={TACTILE}
                    disabled={busy}
                    tabIndex={revealed ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      answer(false);
                    }}
                  >
                    Need Practice
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        <p className="mt-6 text-muted-foreground">No cards for this language.</p>
      )}

      <AchievementPopup
        open={corner !== null}
        variant="corner"
        title={corner?.title ?? ""}
        subtitle={corner?.subtitle ?? ""}
        onClose={() => setCorner(null)}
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
