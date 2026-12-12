import { describe, expect, it } from "vitest";
import { classify, createDetector, motionG, thresholds } from "../lib/detection";
import { firstPresetDecision, presets, presetSamples } from "../lib/presets";

const [crash, pothole, drop, sliding] = presets;

it.each([
  [crash, "severe", 2000],
  [sliding, "severe", 5200],
  [pothole, "none", 2000],
  [drop, "minor", 2000],
] as const)("reports the first streaming decision for $id", (preset, severity, latencyMs) => {
  expect(firstPresetDecision(preset)).toEqual({ severity, latencyMs });
});

describe("shared crash classifier", () => {
  it("escalates the moving severe crash fixture", () => {
    expect(classify(presetSamples(crash))).toEqual({
      severity: "severe", peakG: 7.8, preSpeedKmh: 48, speedDropKmh: 48, still: true,
    });
  });
  it("does not escalate a pothole when movement continues", () => {
    expect(classify(presetSamples(pothole))).toMatchObject({ severity: "none", peakG: 4.5, still: false, speedDropKmh: 2 });
  });
  it("uses check-in for a low-speed phone drop", () => {
    expect(classify(presetSamples(drop))).toMatchObject({ severity: "minor", still: true, speedDropKmh: 2 });
  });
  it("keeps one live detector observing through four seconds of tumbling", () => {
    const detector = createDetector();
    const samples = presetSamples(sliding);
    for (const sample of samples.filter(({ at }) => at < 7200)) {
      expect(detector.push(sample)).toBeUndefined();
    }
    expect(detector.push(samples.find(({ at }) => at === 7200)!)).toMatchObject({
      severity: "severe", peakG: sliding.peak, still: true, speedDropKmh: 48,
    });
    expect(classify(samples).severity).toBe("severe");
  });
  it.each([[30_000, "severe"], [30_100, "minor"], [Infinity, "minor"]])(
    "classifies a high-g impact with stillness onset at %s ms as %s",
    (onset, severity) => {
      const samples = Array.from({ length: 314 }, (_, index) => {
        const at = (index - 1) * 100;
        return { at, g: at === 0 ? 6 : at >= onset ? 0 : 0.9, speedKmh: at === 0 ? undefined : at >= onset ? 0 : 35 };
      });
      expect(classify(samples)).toMatchObject({ severity, still: severity === "severe" });
    },
  );
  it("confirms a 30-second stillness onset on a slower but continuous sensor", () => {
    const samples = Array.from({ length: 161 }, (_, index) => {
      const at = (index - 1) * 200;
      return { at, g: at === 0 ? 7.8 : at >= 30_000 ? 0.04 : 0.9,
        speedKmh: at === 0 ? undefined : at >= 30_000 ? 0 : 48 };
    });
    expect(classify(samples)).toMatchObject({ severity: "severe", still: true });
  });
  it("considers the first sample after a short observation as a new impact", () => {
    const approach = [{ at: 0, g: 0.5, speedKmh: 35 }, { at: 100, g: 4.5 },
      ...Array.from({ length: 19 }, (_, index) => ({ at: 200 + index * 100, g: 0.8, speedKmh: 35 }))];
    const next = [{ at: 2101, g: 7.8 },
      ...Array.from({ length: 20 }, (_, index) => ({ at: 2201 + index * 100, g: 0.05, speedKmh: 0 }))];
    expect(classify([...approach, ...next])).toMatchObject({ severity: "severe", peakG: 7.8, speedDropKmh: 35 });
  });
  it("never promotes absent pre-speed", () => {
    const samples = presetSamples(crash).map(({ at, g }) => ({ at, g }));
    expect(classify(samples)).toMatchObject({ severity: "minor", preSpeedKmh: null, speedDropKmh: null });
  });
  it("uses inclusive thresholds", () => {
    const samples = presetSamples(crash);
    const adjusted = samples.map((sample) =>
      ({ ...sample, g: sample.at === 2000 ? thresholds.severeG : sample.g, speedKmh: sample.at < 2000 ? 18 : 6 }));
    expect(classify(adjusted)).toMatchObject({ severity: "severe", speedDropKmh: 12 });
  });
  it("does not promote a spike just below the severe threshold", () => {
    const samples = presetSamples(crash).map((sample) => sample.at === 2000 ? { ...sample, g: 5.49 } : sample);
    expect(classify(samples).severity).toBe("minor");
  });
  it("does not treat a measurement gap as stillness", () => {
    const samples = presetSamples(crash).filter(({ at }) => at < 2200 || at >= 3300);
    expect(classify(samples)).toMatchObject({ severity: "none", still: false });
  });
  it("does not act on timestamp duplicates or a trace ending at impact", () => {
    const detector = createDetector();
    const impactOnly = presetSamples(crash).filter(({ at }) => at <= 2000);
    for (const sample of impactOnly) expect(detector.push(sample)).toBeUndefined();
    for (let n = 0; n < 20; n++) expect(detector.push({ at: 2000, g: 0 })).toBeUndefined();
  });
  it("ignores stale pre-impact GPS speed repeated in post-impact events", () => {
    const samples = presetSamples(crash).map((sample) => ({ ...sample, speedKmh: 48, speedAt: 1800 }));
    expect(classify(samples)).toMatchObject({ severity: "severe", speedDropKmh: 48 });
  });
  it("expires a pre-impact GPS fix using the fix time", () => {
    const samples = presetSamples(crash).map((sample) =>
      sample.at < 2000 ? { ...sample, speedAt: -3000 } : sample);
    expect(classify(samples)).toMatchObject({ severity: "minor", preSpeedKmh: null });
  });
  it("downgrades to check-in when fresh GPS shows continuing movement after a hard impact", () => {
    const samples = presetSamples(crash).map((sample) =>
      sample.at > 2000 ? { ...sample, speedKmh: 30 } : sample);
    expect(classify(samples)).toMatchObject({ severity: "minor", speedDropKmh: 18, still: true });
  });
  it("keeps the observed peak on a trace that ends early", () => {
    expect(classify([{ at: 0, g: 3.3 }, { at: 100, g: 7.7 }])).toMatchObject({ severity: "none", peakG: 7.7 });
  });
  it("uses linear acceleration and falls back to gravity-adjusted magnitude", () => {
    expect(motionG({ acceleration: { x: 9.80665, y: 0, z: 0 }, accelerationIncludingGravity: null })).toBeCloseTo(1);
    expect(motionG({ acceleration: null, accelerationIncludingGravity: { x: 0, y: 0, z: 9.80665 } })).toBeCloseTo(0);
    expect(motionG({ acceleration: { x: null, y: 0, z: 0 }, accelerationIncludingGravity: null })).toBeNull();
  });
});
