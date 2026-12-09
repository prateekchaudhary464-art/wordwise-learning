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

type Stats = ReturnType<typeof computeProgress> & { goal: number; review: { word: string; meaning: string; language: string }[] };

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
      const p = computeProgress(attempts, goal, new Date());
      let review: Stats["review"] = [];
      if (p.needPractice.length) {
        const { data } = await supabase.from("vocabulary").select("word, meaning, language").in("id", p.needPractice);
        review = data ?? [];
      }
      setStats({ ...p, goal, review });
    })();
  }, []);

  if (!stats) return <p className="text-muted-foreground">Loading…</p>;

  return (
    <section>
      <h1 className="text-4xl font-extrabold">My progress</h1>
      <div className="mt-6 card-paper p-6">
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
