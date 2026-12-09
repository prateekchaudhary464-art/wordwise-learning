import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { MynahBrand } from "@/components/MynahMascot";
import { PROGRESS_EVENT, computeStreak, getRank } from "@/lib/gamification";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: AuthenticatedLayout,
});

const NAV_ITEMS = [
  { to: "/flashcards", label: "Flashcards", emoji: "🃏" },
  { to: "/chat", label: "Chat", emoji: "💬" },
  { to: "/progress", label: "Progress", emoji: "🏆" },
] as const;

const TAB_BASE =
  "inline-flex items-center gap-1.5 rounded-2xl border-2 border-b-4 px-3 py-1.5 text-sm font-bold transition-all active:border-b-2 active:translate-y-0.5";

function AuthenticatedLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(0);

  const refresh = useCallback(async (): Promise<void> => {
    const { data } = await supabase.from("attempts").select("sessions!inner(started_at)");
    const rows = data ?? [];
    setTotal(rows.length);
    setStreak(computeStreak(rows.map((r) => r.sessions.started_at), new Date()));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, pathname]);

  useEffect(() => {
    const handler = (): void => {
      void refresh();
    };
    window.addEventListener(PROGRESS_EVENT, handler);
    return () => {
      window.removeEventListener(PROGRESS_EVENT, handler);
    };
  }, [refresh]);

  const rank = getRank(total);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b-2 border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <MynahBrand />

          <nav className="order-3 flex w-full gap-1.5 sm:order-none sm:w-auto" aria-label="Main">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={TAB_BASE}
                activeProps={{
                  className: "border-teal-800 bg-teal-600 text-white shadow-md dark:border-teal-300/40",
                }}
                inactiveProps={{
                  className: "border-transparent text-foreground/70 hover:bg-secondary",
                }}
              >
                <span aria-hidden="true">{item.emoji}</span>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span
              title="Daily streak"
              className="inline-flex items-center gap-1 rounded-full border-2 border-b-4 border-orange-300 bg-orange-50 px-3 py-1 text-sm font-extrabold text-orange-600 dark:border-orange-500/50 dark:bg-orange-950 dark:text-orange-300"
            >
              <span aria-hidden="true">🔥</span>
              {streak}
            </span>
            <span
              title={`${total} cards practiced`}
              className={`inline-flex items-center gap-1 rounded-full border-2 border-b-4 px-3 py-1 text-sm font-extrabold dark:brightness-150 ${rank.current.badgeClass}`}
            >
              <span aria-hidden="true">{rank.current.emoji}</span>
              {rank.current.name}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </div>
    </div>
  );
}
