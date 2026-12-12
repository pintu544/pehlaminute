export const thresholds = {
  spikeG: 3.2,
  severeG: 5.5,
  stillG: 0.22,
  settleMs: 650,
  observeMs: 2000,
  severeObserveMs: 30_000,
  stillSpanMs: 1100,
  sampleGapMs: 350,
  minimumStillSamples: 8,
  stillRatio: 0.8,
  preSpeedKmh: 18,
  stoppedSpeedKmh: 8,
  speedDropKmh: 12,
  preWindowMs: 3000,
} as const;

export type MotionSample = { at: number; g: number; speedKmh?: number; speedAt?: number };
export type Severity = "none" | "minor" | "severe";
export type Detection = {
  severity: Severity;
  peakG: number;
  preSpeedKmh: number | null;
  speedDropKmh: number | null;
  still: boolean;
};

function validSpeed(sample: MotionSample) {
  return sample.speedKmh !== undefined && Number.isFinite(sample.speedKmh) && sample.speedKmh >= 0;
}

function isStill(samples: MotionSample[]) {
  return samples.length >= thresholds.minimumStillSamples &&
    samples[samples.length - 1].at - samples[0].at >= thresholds.stillSpanMs &&
    samples.every((entry, index) => index === 0 || entry.at - samples[index - 1].at <= thresholds.sampleGapMs) &&
    samples.filter((entry) => entry.g <= thresholds.stillG).length / samples.length >= thresholds.stillRatio &&
    samples.slice(-3).every((entry) => entry.g <= thresholds.stillG);
}

export function createDetector() {
  let history: MotionSample[] = [];
  let spike: MotionSample | undefined;
  let peakG = 0;
  let lastAt = -Infinity;
  let preSpeedKmh: number | undefined;
  let after: MotionSample[] = [];
  let lastSpeed: MotionSample | undefined;
  let extending = false;

  function trackApproach(sample: MotionSample) {
    history = history.filter((entry) => sample.at - (entry.speedAt ?? entry.at) <= thresholds.preWindowMs);
    if (sample.g < thresholds.spikeG) {
      if (validSpeed(sample) && (sample.speedAt ?? sample.at) <= sample.at) {
        history.push(sample);
      }
      return;
    }
    spike = sample;
    peakG = sample.g;
    preSpeedKmh = history.at(-1)?.speedKmh;
  }

  function push(sample: MotionSample): Detection | undefined {
    if (!Number.isFinite(sample.at) || sample.at <= lastAt ||
        !Number.isFinite(sample.g) || sample.g < 0) return;
    lastAt = sample.at;
    if (!spike) {
      trackApproach(sample);
      return;
    }

    const age = sample.at - spike.at;
    if (age <= thresholds.observeMs && peakG < thresholds.severeG && sample.g >= thresholds.severeG) {
      // A hard impact after an earlier jolt starts its own settle and observation windows.
      spike = sample;
      peakG = sample.g;
      after = [];
      lastSpeed = undefined;
      return;
    }
    if (age <= thresholds.observeMs || extending && age <= thresholds.severeObserveMs) {
      peakG = Math.max(peakG, sample.g);
    }
    const settledAt = spike.at + thresholds.settleMs;
    const speedAt = sample.speedAt ?? sample.at;
    if (validSpeed(sample) && speedAt >= settledAt && speedAt <= sample.at &&
        (extending || age <= thresholds.observeMs) &&
        (!lastSpeed || speedAt >= (lastSpeed.speedAt ?? lastSpeed.at))) lastSpeed = sample;
    const prior = after.at(-1);
    if (extending && prior && sample.at - prior.at > thresholds.sampleGapMs) after = [];
    if (age >= thresholds.settleMs && (extending || age <= thresholds.observeMs)) after.push(sample);
    if (age < thresholds.observeMs) return;

    const latestOnset = spike.at + thresholds.severeObserveMs;
    if (extending) {
      const cutoff = sample.at - thresholds.stillSpanMs;
      while (after.length > thresholds.minimumStillSamples && after[1].at <= Math.min(cutoff, latestOnset)) after.shift();
    }
    const onset = after[0];
    const still = (!extending || onset?.g <= thresholds.stillG && onset.at <= latestOnset) && isStill(after);
    if (!still && peakG >= thresholds.severeG) {
      extending = true;
      if (sample.at < latestOnset) return;
      // At the boundary, confirm any potential onset already observed. Eight samples
      // can take longer than the minimum stillness span on a slower sensor.
      const grace = (thresholds.minimumStillSamples - 1) * thresholds.sampleGapMs;
      if (sample.at < latestOnset + grace && after.some((entry) => entry.at <= latestOnset && entry.g <= thresholds.stillG)) return;
    }

    // A continuous still tail estimates zero speed only where a settled GPS reading is absent.
    const settledSpeed = lastSpeed && sample.at - (lastSpeed.speedAt ?? lastSpeed.at) <= thresholds.preWindowMs
      ? lastSpeed.speedKmh : undefined;
    const postSpeed = settledSpeed ?? (still ? 0 : undefined);
    const drop = preSpeedKmh === undefined || postSpeed === undefined ? null : Math.max(0, preSpeedKmh - postSpeed);
    const stopped = still && (settledSpeed ?? 0) <= thresholds.stoppedSpeedKmh;
    const severe = stopped && peakG >= thresholds.severeG &&
      (preSpeedKmh ?? 0) >= thresholds.preSpeedKmh && (drop ?? 0) >= thresholds.speedDropKmh;
    const result: Detection = {
      severity: severe ? "severe" : stopped || peakG >= thresholds.severeG ? "minor" : "none",
      peakG, preSpeedKmh: preSpeedKmh ?? null, speedDropKmh: drop, still,
    };
    const considerNextSpike = peakG < thresholds.severeG && age > thresholds.observeMs;
    spike = undefined;
    history = considerNextSpike ? after.filter((entry) => validSpeed(entry) && (entry.speedAt ?? entry.at) <= entry.at) : [];
    after = [];
    lastSpeed = undefined;
    extending = false;
    if (considerNextSpike) trackApproach(sample);
    return result;
  }

  return { push };
}

export function classify(samples: MotionSample[]): Detection {
  const detector = createDetector();
  const priority = { none: 0, minor: 1, severe: 2 };
  let best: Detection | undefined;
  let observedPeak = 0;
  for (const sample of samples) {
    if (Number.isFinite(sample.g)) observedPeak = Math.max(observedPeak, sample.g);
    const outcome = detector.push(sample);
    if (outcome && (!best || priority[outcome.severity] > priority[best.severity] ||
      (outcome.severity === best.severity && outcome.peakG > best.peakG))) best = outcome;
  }
  return best ?? { severity: "none", peakG: observedPeak, preSpeedKmh: null, speedDropKmh: null, still: false };
}

export function motionG(event: Pick<DeviceMotionEvent, "acceleration" | "accelerationIncludingGravity">) {
  const magnitude = (value: DeviceMotionEventAcceleration | null) => {
    if (!value || value.x === null || value.y === null || value.z === null) return null;
    const g = Math.hypot(value.x, value.y, value.z) / 9.80665;
    return Number.isFinite(g) ? g : null;
  };
  const linear = magnitude(event.acceleration);
  const combined = magnitude(event.accelerationIncludingGravity);
  return linear ?? (combined === null ? null : Math.abs(combined - 1));
}
