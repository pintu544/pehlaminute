import facilities from "../fixtures/facilities.json";
import landmarks from "../fixtures/landmarks.json";
import type { Severity } from "./detection";

export type Coordinates = { lat: number; lng: number };
export const SAMPLE_LOCATION = { lat: 25.9241, lng: 85.0262 } satisfies Coordinates;
export function haversine(a: Coordinates, b: Coordinates) {
  const rad = Math.PI / 180;
  const deltaLat = (b.lat - a.lat) * rad;
  const deltaLng = (b.lng - a.lng) * rad;
  const value = Math.sin(deltaLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(deltaLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, value)));
}

export function nearestLandmark(position: Coordinates) {
  const candidates = landmarks.map((landmark) => ({ ...landmark, km: haversine(position, landmark) }));
  const nearest = candidates.sort((a, b) => a.km - b.km)[0];
  return nearest.km <= 30 ? nearest : undefined;
}

export function rankFacilities(position: Coordinates, severity: Exclude<Severity, "none">, elapsedMinutes = 0) {
  if (haversine(position, SAMPLE_LOCATION) > 75) return [];
  const byArrival = facilities.map((facility) => {
    const km = haversine(position, facility);
    const eta = Math.max(1, Math.ceil(km * 1.35 / 45 * 60));
    const budgetMinutes = 60 - Math.max(0, elapsedMinutes) - eta;
    return { ...facility, km, eta, budgetMinutes, overBudget: budgetMinutes < 0 };
  }).sort((a, b) => a.eta - b.eta || a.km - b.km || a.id.localeCompare(b.id));

  const stabilise = byArrival.find((facility) => facility.beds > 0 && (severity === "minor" || facility.blood));
  const definitive = byArrival.find((facility) => facility.beds > 0 && facility.level <= 2 && facility.icu && facility.blood);
  const ordered = [stabilise, definitive, ...byArrival].filter((facility) => facility !== undefined);
  return [...new Set(ordered)].map((facility) => ({
    ...facility,
    stabilise: facility === stabilise,
    definitive: facility === definitive,
    reasons: [
      ...(facility === stabilise ? [severity === "severe" ? "Nearest with a blood bank and sample beds" : "Nearest with sample beds"] : []),
      ...(facility === definitive ? [`Fastest Level ${facility.level} trauma option with ICU, blood bank and sample beds`] : []),
    ],
  }));
}
