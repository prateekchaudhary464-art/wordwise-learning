import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { computeProgress } from "@/lib/practice";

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

type Tier = {
  name: string;
  min: number;
  emoji: string;
  badgeClass: string;
};

const TIERS: Tier[] = [
  { name: "Bronze", min: 0, emoji: "🥉", badgeClass: "bg-amber-700/15 text-amber-800 border-amber-700/40" },
  { name: "Silver", min: 5, emoji: "🥈", badgeClass: "bg-slate-400/20 text-slate-600 border-slate-400/60" },
  { name: "Gold", min: 15, emoji: "🥇", badgeClass: "bg-yellow-400/20 text-yellow-700 border-yellow-500/60" },
  { name: "Diamond", min: 30, emoji: "💎", badgeClass: "bg-cyan-400/20 text-cyan-700 border-cyan-500/60" },
  { name: "Kohinoor", min: 50, emoji: "👑", badgeClass: "bg-fuchsia-500/15 text-fuchsia-700 border-fuchsia-500/60" },
];

function getRank(totalAttempts: number): { current: Tier; next: Tier | null; remaining: number } {
  let index = 0;
  for (let i = 0; i < TIERS.length; i += 1) {
    if (totalAttempts >= TIERS[i].min) {
      index = i;
    }
  }
  const current = TIERS[index];
  const next = index + 1 < TIERS.length ? TIERS[index + 1] : null;
  const remaining = next ? Math.max(0, next.min - totalAttempts) : 0;
  return { current, next, remaining };
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function computeStreak(startedAtValues: string[], today: Date): number {
  const days = new Set<string>();
  for (const value of startedAtValues) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      days.add(toDateKey(parsed));
    }
  }
  if (days.size === 0) return 0;

  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // If nothing yet today, the streak is still alive if yesterday was practiced.
  if (!days.has(toDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (days.has(toDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

type Stats = ReturnType<typeof computeProgress> & {
  goal: number;
  review: { word: string; meaning: string; language: string }[];
  totalAttempts: number;
  streak: number;
};

function ProgressPage() {
  const [stats, setStats] = useState<Stats | null>(null);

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

  if (!stats) return <p className="text-muted-foreground">Loading…</p>;

  const rank = getRank(stats.totalAttempts);

  return (
    <section>
      <h1 className="text-4xl font-extrabold">My progress</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="card-paper p-6">
          <p className="text-sm text-muted-foreground">Learner rank</p>
          <div className="mt-2 flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-lg font-extrabold ${rank.current.badgeClass}`}
            >
              <span aria-hidden="true">{rank.current.emoji}</span>
              {rank.current.name}
            </span>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {rank.next
              ? `${rank.remaining} more ${rank.remaining === 1 ? "card" : "cards"} to reach ${rank.next.name}`
              : "You've reached the highest rank. Legendary!"}
          </p>
        </div>

        <div className="card-paper p-6">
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
      </div>

      <div className="mt-4 card-paper p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Today's goal</h2>
          <span className="text-sm text-muted-foreground">{stats.todayCount} / {stats.goal} cards</span>
        </div>
        <Progress value={stats.goalPercent} className="mt-3 h-3" />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="card-paper p-6"><p className="text-sm text-muted-foreground">Total words practiced</p><p className="font-display text-5xl font-extrabold text-primary">{stats.wordsPracticed}</p></div>
        <div className="card-paper p-6"><p className="text-sm text-muted-foreground">Accuracy</p><p className="font-display text-5xl font-extrabold text-primary">{stats.accuracy}%</p></div>
      </div>
      <div className="mt-4 card-paper p-6">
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
    </section>
  );
}
