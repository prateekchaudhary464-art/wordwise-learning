export const LANGUAGES = ["Hindi", "English", "Spanish", "French"] as const;
export type Language = (typeof LANGUAGES)[number];

export const SPEECH_LANG: Record<Language, string> = {
  Hindi: "hi-IN",
  English: "en-US",
  Spanish: "es-ES",
  French: "fr-FR",
};

/** Returns a positive whole number, or an error message for blank, zero, negative or invalid input. */
export function parseDailyGoal(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  const t = raw.trim();
  if (t === "") return { ok: false, error: "Please enter a daily goal." };
  const n = Number(t);
  if (!Number.isInteger(n)) return { ok: false, error: "Daily goal must be a whole number." };
  if (n <= 0) return { ok: false, error: "Daily goal must be at least 1." };
  return { ok: true, value: n };
}

export function isBlankMessage(text: string) {
  return text.trim().length === 0;
}

export type AttemptRow = { vocabulary_id: string; correct: boolean; started_at: string };

export function computeProgress(attempts: AttemptRow[], dailyGoal: number, today: Date) {
  const day = today.toISOString().slice(0, 10);
  const todayCount = attempts.filter((a) => a.started_at.slice(0, 10) === day).length;
  const total = attempts.length;
  const correct = attempts.filter((a) => a.correct).length;
  const wordsPracticed = new Set(attempts.map((a) => a.vocabulary_id)).size;
  const needPractice = [...new Set(attempts.filter((a) => !a.correct).map((a) => a.vocabulary_id))];
  return {
    todayCount,
    goalPercent: dailyGoal > 0 ? Math.min(100, Math.round((todayCount / dailyGoal) * 100)) : 0,
    wordsPracticed,
    accuracy: total === 0 ? 0 : Math.round((correct / total) * 100),
    needPractice,
  };
}

/** Rule-based tutor used when no live AI key is available. */
export function mockTutorReply(message: string, hints: { word: string; meaning: string }[]) {
  const lower = message.toLowerCase();
  const used = hints.filter((h) => lower.includes(h.word.split(" ")[0]!.toLowerCase()));
  if (used.length === 0) {
    const h = hints[0];
    return h
      ? `Nice try! Now try using a hint word, e.g. "${h.word}" (${h.meaning}).`
      : "Nice try! Keep practicing.";
  }
  const words = used.map((u) => `"${u.word}"`).join(", ");
  const tip = message.trim().endsWith(".") || message.trim().endsWith("!") || message.trim().endsWith("?")
    ? "Great punctuation too."
    : "Tip: end your sentence with punctuation.";
  return `Well done — you used ${words} correctly. ${tip}`;
}
