import { describe, expect, it } from "vitest";
import { CHECK_IN_WINDOW_MS, countdown, secondsLeft } from "../lib/countdown";

const start = () => countdown({ phase: "idle" }, { type: "begin", now: 1000 });

describe("cancel window", () => {
  it("begins with 15 seconds and a fixed deadline", () => {
    expect(start()).toEqual({ phase: "counting", startedAt: 1000, deadline: 16000 });
    expect(secondsLeft(start(), 1000)).toBe(15);
    expect(secondsLeft(start(), 15999)).toBe(1);
  });
  it("accepts cancellation one millisecond before expiry", () => {
    expect(countdown(start(), { type: "cancel", now: 15999 }).phase).toBe("canceled");
  });
  it("expires at the deadline even if a cancel click runs before the timer callback", () => {
    expect(countdown(start(), { type: "cancel", now: 16000 }).phase).toBe("expired");
  });
  it("expires after throttled ticks and keeps terminal state stable", () => {
    const expired = countdown(start(), { type: "tick", now: 30000 });
    expect(expired.phase).toBe("expired");
    expect(countdown(expired, { type: "tick", now: 35000 })).toBe(expired);
  });
  it("cannot postpone an existing countdown with a second trigger", () => {
    const started = start();
    expect(countdown(started, { type: "begin", now: 3000 })).toBe(started);
  });
  it("gives a minor check-in 60 seconds before it expires", () => {
    const checkIn = countdown({ phase: "idle" }, { type: "begin", now: 1000, duration: CHECK_IN_WINDOW_MS });
    expect(secondsLeft(checkIn, 1000)).toBe(60);
    expect(countdown(checkIn, { type: "cancel", now: 60_999 }).phase).toBe("canceled");
    expect(countdown(checkIn, { type: "tick", now: 61_000 }).phase).toBe("expired");
  });
});
