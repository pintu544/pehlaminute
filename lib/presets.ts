import { createDetector, type MotionSample, type Severity } from "./detection";

export const presets = [
  { id: "crash", hi: "गंभीर टक्कर", en: "Severe crash", detail: "Moving rider, hard impact, then stillness", icon: "impact", before: 48, peak: 7.8, after: 0, impactAt: 2000, expected: "severe" },
  { id: "pothole", hi: "गड्ढे का झटका", en: "Pothole false alarm", detail: "Sharp jolt, with movement continuing", icon: "road", before: 33, peak: 4.5, after: 31, impactAt: 2000, expected: "none" },
  { id: "drop", hi: "फ़ोन गिरना", en: "Phone drop", detail: "Hard impact while nearly stationary", icon: "phone", before: 2, peak: 6.3, after: 0, impactAt: 2000, expected: "minor" },
  { id: "sliding", hi: "फिसलती टक्कर", en: "Sliding crash", detail: "Hard impact, four seconds of tumbling, then stillness", icon: "impact", before: 48, peak: 7.8, after: 0, impactAt: 2000, expected: "severe", tumbleMs: 4000 },
] as const;

export type Preset = (typeof presets)[number];

export function presetSamples(preset: Preset): MotionSample[] {
  const tumbleMs = "tumbleMs" in preset ? preset.tumbleMs : 0;
  const interval = 100;
  return Array.from({ length: 1 + (preset.impactAt + 2000 + tumbleMs) / interval }, (_, index) => {
    const at = index * interval;
    if (at < preset.impactAt) return { at, g: 0.25 + (index % 4) * 0.12, speedKmh: preset.before };
    if (at === preset.impactAt) return { at, g: preset.peak };
    if (at <= preset.impactAt + tumbleMs) return { at, g: 0.6 + (index % 5) * 0.42, speedKmh: 20 };
    return { at, g: preset.after ? 0.42 + (index % 5) * 0.18 : 0.04 + (index % 4) * 0.03, speedKmh: preset.after };
  });
}

export function firstPresetDecision(preset: Preset): { severity: Severity; latencyMs: number } | undefined {
  const detector = createDetector();
  for (const sample of presetSamples(preset)) {
    const result = detector.push(sample);
    if (result) return { severity: result.severity, latencyMs: sample.at - preset.impactAt };
  }
}
