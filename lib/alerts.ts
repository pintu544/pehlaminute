import type { Detection } from "./detection";
import { CANCEL_WINDOW_MS, CHECK_IN_WINDOW_MS } from "./countdown";
import { nearestLandmark, type Coordinates } from "./facilities";

export const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"] as const;
export type Profile = { name: string; blood: (typeof bloodGroups)[number]; contact: string; vehicle: string };
export const emptyProfile: Profile = { name: "", blood: "Unknown", contact: "", vehicle: "" };
export type LocatedPosition = Coordinates & { source: "gps" | "sample"; accuracy?: number };
export type Location = LocatedPosition | { source: "unavailable" };
export type AlertDraft = {
  id: string;
  source: "simulated" | "device";
  detectedAt: number;
  countdownAt: number;
  preparedAt: number;
  severity: "minor" | "severe";
  peakG: number;
  speedDropKmh: number | null;
  location: Location;
  landmark: string | null;
  profile: Profile;
};
export type Alert = AlertDraft & {
  sentAt?: number;
  deliveryError?: string;
  latencyMs?: number;
  acceptedAt?: number;
  assignedAt?: number;
  facilityId?: string;
};

function randomId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function prepareAlert(
  detection: Detection,
  source: AlertDraft["source"],
  timing: Pick<AlertDraft, "detectedAt" | "countdownAt" | "preparedAt">,
  location: Location,
  profile: Profile,
): AlertDraft {
  return {
    ...timing,
    id: `${source === "simulated" ? "SIM" : "PM"}-${randomId()}`,
    source,
    severity: detection.severity === "severe" ? "severe" : "minor",
    peakG: Math.round(detection.peakG * 100) / 100,
    speedDropKmh: detection.speedDropKmh,
    location,
    landmark: location.source === "unavailable" ? null : nearestLandmark(location)?.name ?? null,
    profile,
  };
}

export const validInbox = (value: string | null): value is string => value !== null && /^[a-f0-9]{32}$/.test(value);
export const validId = (value: unknown): value is string =>
  typeof value === "string" && /^(SIM|PM)-[a-f0-9-]{36}$/.test(value);
export const validContact = (value: string) => value === "" || /^\+?[0-9]{7,15}$/.test(value);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const PREPARATION_CLOCK_SKEW_MS = 5_000;

function validateLocation(value: unknown, source: AlertDraft["source"]): Location | null {
  if (!object(value)) return null;
  if (source === "device" && value.source === "unavailable") return { source: "unavailable" };
  const expectedSource = source === "device" ? "gps" : "sample";
  if (value.source !== expectedSource ||
      !finite(value.lat) || Math.abs(value.lat) > 90 ||
      !finite(value.lng) || Math.abs(value.lng) > 180 ||
      (value.accuracy !== undefined && (!finite(value.accuracy) || value.accuracy < 0))) return null;
  return { source: expectedSource, lat: value.lat, lng: value.lng, accuracy: value.accuracy };
}

export function validateDraft(value: unknown, now = Date.now()): AlertDraft | null {
  if (!object(value)) return null;
  const { id, source, detectedAt, countdownAt, preparedAt, severity, peakG, speedDropKmh, location, profile } = value;
  const duration = severity === "minor" ? CHECK_IN_WINDOW_MS : CANCEL_WINDOW_MS;
  if (!validId(id) || (source !== "simulated" && source !== "device") ||
      id.startsWith("SIM-") !== (source === "simulated") ||
      !finite(detectedAt) || !finite(countdownAt) || !finite(preparedAt) ||
      detectedAt <= 0 || countdownAt < detectedAt || preparedAt - countdownAt < duration ||
      preparedAt > now + PREPARATION_CLOCK_SKEW_MS || ![detectedAt, countdownAt, preparedAt].every(Number.isSafeInteger) ||
      (severity !== "minor" && severity !== "severe") || !finite(peakG) || peakG < 0 || peakG > 100 ||
      (speedDropKmh !== null && (!finite(speedDropKmh) || speedDropKmh < 0)) ||
      !object(profile) || !text(profile.name, 60) || !text(profile.vehicle, 48) ||
      !text(profile.contact, 16) || !validContact(profile.contact) ||
      !bloodGroups.includes(profile.blood as Profile["blood"])) return null;
  const position = validateLocation(location, source);
  if (!position) return null;
  return {
    id, source, detectedAt, countdownAt, preparedAt, severity, peakG, speedDropKmh,
    location: position,
    landmark: position.source === "unavailable" ? null : nearestLandmark(position)?.name ?? null,
    profile: { name: profile.name, vehicle: profile.vehicle, contact: profile.contact, blood: profile.blood as Profile["blood"] },
  };
}

export function formatLatency(alert: Alert) {
  return alert.latencyMs === undefined ? "Sender timing unavailable" :
    `${alert.latencyMs.toLocaleString("en-IN")} ms`;
}

export function mergeAlerts(entries: Alert[], updates: Alert[]) {
  const alerts = new Map(entries.map((entry) => [entry.id, entry]));
  for (const update of updates) {
    const current = alerts.get(update.id);
    alerts.set(update.id, {
      ...current, ...update,
      sentAt: current?.sentAt ?? update.sentAt,
      deliveryError: current?.sentAt || update.sentAt ? undefined : update.deliveryError ?? current?.deliveryError,
      latencyMs: current?.latencyMs ?? update.latencyMs,
      acceptedAt: current?.acceptedAt ?? update.acceptedAt,
      assignedAt: current?.assignedAt ?? update.assignedAt,
      facilityId: current?.facilityId ?? update.facilityId,
    });
  }
  return [...alerts.values()].sort((a, b) => b.detectedAt - a.detectedAt).slice(0, 50);
}
