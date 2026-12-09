export type Tier = {
  name: string;
  min: number;
  emoji: string;
  badgeClass: string;
  glowClass: string;
};

export const TIERS: Tier[] = [
  {
    name: "Bronze",
    min: 0,
    emoji: "🥉",
    badgeClass: "bg-amber-700/15 text-amber-800 border-amber-700/40",
    glowClass: "shadow-[0_0_22px_rgba(180,83,9,0.55)] ring-2 ring-amber-600",
  },
  {
    name: "Silver",
    min: 5,
    emoji: "🥈",
    badgeClass: "bg-slate-400/20 text-slate-600 border-slate-400/60",
    glowClass: "shadow-[0_0_22px_rgba(148,163,184,0.8)] ring-2 ring-slate-400",
  },
  {
    name: "Gold",
    min: 15,
    emoji: "🥇",
    badgeClass: "bg-yellow-400/20 text-yellow-700 border-yellow-500/60",
    glowClass: "shadow-[0_0_24px_rgba(250,204,21,0.8)] ring-2 ring-yellow-400",
  },
  {
    name: "Diamond",
    min: 30,
    emoji: "💎",
    badgeClass: "bg-cyan-400/20 text-cyan-700 border-cyan-500/60",
    glowClass: "shadow-[0_0_24px_rgba(34,211,238,0.75)] ring-2 ring-cyan-400",
  },
  {
    name: "Kohinoor",
    min: 50,
    emoji: "👑",
    badgeClass: "bg-fuchsia-500/15 text-fuchsia-700 border-fuchsia-500/60",
    glowClass: "shadow-[0_0_26px_rgba(217,70,239,0.7)] ring-2 ring-fuchsia-500",
  },
];

export type Rank = {
  current: Tier;
  next: Tier | null;
  remaining: number;
  index: number;
};

export function getRank(totalAttempts: number): Rank {
  let index = 0;
  TIERS.forEach((tier, i) => {
    if (totalAttempts >= tier.min) {
      index = i;
    }
  });
  const current = TIERS[index] ?? TIERS[0]!;
  const next = TIERS[index + 1] ?? null;
  const remaining = next ? Math.max(0, next.min - totalAttempts) : 0;
  return { current, next, remaining, index };
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeStreak(startedAtValues: string[], today: Date): number {
  const days = new Set<string>();
  for (const value of startedAtValues) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      days.add(toDateKey(parsed));
    }
  }
  if (days.size === 0) return 0;

  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // Nothing yet today? The streak is still alive if yesterday was practiced.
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

export const PROGRESS_EVENT = "mynah:progress";

/** Tells the nav bar to re-read streak and rank after a new attempt is saved. */
export function notifyProgress(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PROGRESS_EVENT));
  }
}
