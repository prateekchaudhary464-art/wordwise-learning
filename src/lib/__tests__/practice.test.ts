import { describe, expect, it } from "vitest";
import { clampDailyGoal, computeProgress, isBlankMessage, parseDailyGoal } from "../practice";

describe("daily goal", () => {
  it("blocks blank", () => expect(parseDailyGoal("  ").ok).toBe(false));
  it("blocks zero", () => expect(parseDailyGoal("0").ok).toBe(false));
  it("blocks negative", () => expect(parseDailyGoal("-3").ok).toBe(false));
  it("accepts 5", () => expect(parseDailyGoal("5")).toEqual({ ok: true, value: 5 }));
  it("accepts the 1 and 40 limits", () => {
    expect(parseDailyGoal("1")).toEqual({ ok: true, value: 1 });
    expect(parseDailyGoal("40")).toEqual({ ok: true, value: 40 });
  });
  it("blocks 41 and above with a clear message", () => {
    const r = parseDailyGoal("41");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/40/);
  });
  it("blocks decimals", () => expect(parseDailyGoal("2.5").ok).toBe(false));
  it("clamps stored goals into 1-40", () => {
    expect(clampDailyGoal(0)).toBe(1);
    expect(clampDailyGoal(99)).toBe(40);
    expect(clampDailyGoal(20)).toBe(20);
    expect(clampDailyGoal(null)).toBe(5);
  });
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
