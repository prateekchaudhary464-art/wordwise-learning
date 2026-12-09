import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { AchievementPopup } from "@/components/AchievementPopup";
import { MynahMascot } from "@/components/MynahMascot";
import { supabase } from "@/integrations/supabase/client";
import { computeProgress } from "@/lib/practice";
import { TIERS, computeStreak, getRank } from "@/lib/gamification";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/progress")({
  head: () => ({
    meta: [
      { title: "My Progress — AI Language Learning Companion" },
      { name: "description", content: "See your daily goal, words practiced, accuracy and words to review." },
      { property: "og:title", content: "My Progress — AI Language Learning Companion" },
      { property: "og:description", content: "See your daily goal, words practiced, accuracy and words to review." },
    ],
  }),
  component: ProgressPage,
});

type Stats = ReturnType<typeof computeProgress> & {
  goal: number;
  review: { word: string; meaning: string; language: string }[];
  totalAttempts: number;
  streak: number;
};

const CARD =
  "card-paper rounded-2xl border-2 border-b-4 shadow-[0_4px_0_0_rgba(120,80,40,0.12),0_12px_24px_-10px_rgba(120,80,40,0.3)]";

function ProgressPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [rankPopup, setRankPopup] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id ?? "";
      const [{ data: pref }, { data: rows }] = await Promise.all([
        supabase.from("preferences").select("daily_goal").eq("user_id", uid).maybeSingle(),
        supabase.from("attempts").select("vocabulary_id, correct, sessions!inner(started_at)"),
      ]);
      const goal = pref?.daily_goal ?? 5;
      const attempts = (rows ?? []).map((r) => ({ vocabulary_id: r.vocabulary_id, correct: r.correct, started_at: r.sessions.started_at }));
      const now = new Date();
      const p = computeProgress(attempts, goal, now);
      const streak = computeStreak(
        attempts.map((a) => a.started_at),
        now,
      );
      let review: Stats["review"] = [];
      if (p.needPractice.length) {
        const { data } = await supabase.from("vocabulary").select("word, meaning, language").in("id", p.needPractice);
        review = data ?? [];
      }
      setStats({ ...p, goal, review, totalAttempts: attempts.length, streak });
    })();
  }, []);

  // Celebrate Silver and above, once per tier per browser tab session.
  useEffect(() => {
    if (!stats) return;
    const r = getRank(stats.totalAttempts);
    if (r.index < 1) return;
    const key = `mynah-rank-popup-${r.current.name}`;
    try {
      if (window.sessionStorage.getItem(key) === "1") return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Storage unavailable: celebrate anyway.
    }
    setRankPopup(true);
  }, [stats]);

  if (!stats) return <p className="text-muted-foreground">Loading…</p>;

  const rank = getRank(stats.totalAttempts);
  const nextPct = rank.next
    ? Math.min(100, Math.round(((stats.totalAttempts - rank.current.min) / (rank.next.min - rank.current.min)) * 100))
    : 100;

  return (
    <section>
      <div className="flex items-center gap-4">
        <MynahMascot mood="celebrate" size="md" />
        <div>
          <h1 className="text-4xl font-extrabold">My progress</h1>
          <p className="mt-1 text-sm text-muted-foreground">Every card you practice moves you up the ranks.</p>
        </div>
      </div>

      <div className={`mt-6 ${CARD} p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Learner rank</h2>
          <span className="text-sm text-muted-foreground">
            {rank.next
              ? `${rank.remaining} more ${rank.remaining === 1 ? "card" : "cards"} to reach ${rank.next.name}`
              : "You've reached the highest rank. Legendary!"}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-5 gap-2">
          {TIERS.map((tier, idx) => {
            const reached = idx <= rank.index;
            const active = idx === rank.index;
            return (
              <div
                key={tier.name}
                className={cn(
                  "flex flex-col items-center rounded-2xl border-2 border-b-4 px-1 py-3 text-center transition-all",
                  reached ? tier.badgeClass : "border-dashed border-border bg-muted/40 text-muted-foreground opacity-60 grayscale",
                  active && `${tier.glowClass} scale-105`,
                )}
              >
                <span className="text-3xl" aria-hidden="true">{tier.emoji}</span>
                <span className="mt-1 text-xs font-extrabold sm:text-sm">{tier.name}</span>
                <span className="text-[10px] opacity-70">{tier.min}+ cards</span>
              </div>
            );
          })}
        </div>
        <Progress value={nextPct} className="mt-4 h-3" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className={`${CARD} border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 p-6`}>
          <p className="text-sm text-muted-foreground">Daily streak</p>
          <p className="mt-1 flex items-center gap-2 font-display text-5xl font-extrabold text-orange-500">
            <span aria-hidden="true">🔥</span>
            {stats.streak}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {stats.streak === 0
              ? "Practice today to start your streak!"
              : `${stats.streak === 1 ? "day" : "days"} in a row. Keep it going!`}
          </p>
        </div>

        <div className={`${CARD} p-6`}>
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Today's goal</h2>
            <span className="text-sm text-muted-foreground">{stats.todayCount} / {stats.goal} cards</span>
          </div>
          <Progress value={stats.goalPercent} className="mt-3 h-3" />
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className={`${CARD} p-6`}><p className="text-sm text-muted-foreground">Total words practiced</p><p className="font-display text-5xl font-extrabold text-primary">{stats.wordsPracticed}</p></div>
        <div className={`${CARD} p-6`}><p className="text-sm text-muted-foreground">Accuracy</p><p className="font-display text-5xl font-extrabold text-primary">{stats.accuracy}%</p></div>
      </div>

      <div className={`mt-4 ${CARD} p-6`}>
        <h2 className="text-lg font-bold">Words marked "Need Practice"</h2>
        {stats.review.length === 0 ? (
          <p className="mt-2 text-muted-foreground">Nothing to review yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {stats.review.map((w) => (
              <li key={w.word + w.language} className="flex justify-between py-2">
                <span className="font-medium">{w.word}</span>
                <span className="text-sm text-muted-foreground">{w.meaning} · {w.language}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <AchievementPopup
        open={rankPopup}
        variant="modal"
        badge={`${rank.current.emoji} ${rank.current.name} Rank Unlocked!`}
        title={`You're a ${rank.current.name} learner!`}
        subtitle={
          rank.next
            ? `${stats.totalAttempts} cards practiced. ${rank.remaining} more to reach ${rank.next.name}.`
            : `${stats.totalAttempts} cards practiced. You've reached the top rank!`
        }
        onClose={() => setRankPopup(false)}
      />
    </section>
  );
}
