import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  LANGUAGES,
  clampDailyGoal,
  parseDailyGoal,
  type Language,
} from "@/lib/practice";
import { cn } from "@/lib/utils";

const FLAGS: Record<Language, string> = { Hindi: "नमस्ते", English: "Hello", Spanish: "Hola", French: "Bonjour" };

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Choose a Language — AI Language Learning Companion" },
      { name: "description", content: "Pick Hindi, English, Spanish or French, set a daily goal and start practicing." },
      { property: "og:title", content: "Choose a Language — AI Language Learning Companion" },
      { property: "og:description", content: "Pick Hindi, English, Spanish or French, set a daily goal and start practicing." },
    ],
  }),
  component: ChooseLanguage,
});

function ChooseLanguage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [lang, setLang] = useState<Language>("Hindi");
  const [goal, setGoal] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("preferences").select("daily_goal").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => { if (data) setGoal(String(clampDailyGoal(data.daily_goal))); });
  }, [user]);

  async function start() {
    const parsed = parseDailyGoal(goal);
    if (!parsed.ok) return setError(parsed.error);
    setError(null);
    if (!user) return navigate({ to: "/auth" });
    setBusy(true);
    const p = await supabase.from("preferences").upsert({ user_id: user.id, daily_goal: parsed.value });
    if (p.error) { setBusy(false); return toast.error(p.error.message); }
    const s = await supabase.from("sessions").insert({ user_id: user.id, language: lang });
    setBusy(false);
    if (s.error) return toast.error(s.error.message);
    navigate({ to: "/flashcards" });
  }

  return (
    <section>
      <p className="text-sm font-semibold uppercase tracking-widest text-primary">Step 1</p>
      <h1 className="mt-1 text-4xl font-extrabold sm:text-5xl">What will you practice today?</h1>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {LANGUAGES.map((l) => (
          <button
            key={l}
            onClick={() => setLang(l)}
            aria-pressed={lang === l}
            className={cn(
              "card-paper p-5 text-left transition-all hover:-translate-y-0.5",
              lang === l && "border-primary ring-2 ring-primary",
            )}
          >
            <div className="font-display text-2xl font-bold text-primary">{FLAGS[l]}</div>
            <div className="mt-2 font-medium">{l}</div>
          </button>
        ))}
      </div>
      <div className="mt-8 card-paper flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="goal">Daily goal (cards per day, {DAILY_GOAL_MIN}–{DAILY_GOAL_MAX})</Label>
          <Input id="goal" type="number" min={1} max={40} step={1} value={goal} onChange={(e) => setGoal(e.target.value)} aria-invalid={!!error} />
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <Button size="lg" onClick={start} disabled={busy || loading}>Start Practice</Button>
      </div>
      {!loading && !user && (
        <p className="mt-4 text-sm text-muted-foreground">
          You'll need to <Link to="/auth" className="text-primary underline">sign in</Link> to save your practice.
        </p>
      )}
    </section>
  );
}
