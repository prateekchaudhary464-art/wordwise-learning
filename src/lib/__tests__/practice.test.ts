import { describe, expect, it } from "vitest";
import { computeProgress, isBlankMessage, parseDailyGoal } from "../practice";

describe("daily goal", () => {
  it("blocks blank", () => expect(parseDailyGoal("  ").ok).toBe(false));
  it("blocks zero", () => expect(parseDailyGoal("0").ok).toBe(false));
  it("blocks negative", () => expect(parseDailyGoal("-3").ok).toBe(false));
  it("accepts 5", () => expect(parseDailyGoal("5")).toEqual({ ok: true, value: 5 }));
});

describe("chat", () => {
  it("blocks blank messages", () => expect(isBlankMessage("   ")).toBe(true));
});

describe("progress", () => {
  it("computes accuracy, words and need-practice", () => {
    const d = "2026-12-09T05:00:00Z";
    const p = computeProgress(
      [
        { vocabulary_id: "a", correct: true, started_at: d },
        { vocabulary_id: "b", correct: false, started_at: d },
        { vocabulary_id: "a", correct: true, started_at: "2026-12-01T05:00:00Z" },
        { vocabulary_id: "c", correct: true, started_at: d },
      ],
      5,
      new Date(d),
    );
    expect(p.todayCount).toBe(3);
    expect(p.goalPercent).toBe(60);
    expect(p.wordsPracticed).toBe(3);
    expect(p.accuracy).toBe(75);
    expect(p.needPractice).toEqual(["b"]);
  });
});
