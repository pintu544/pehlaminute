import type { LocatedPosition, Location } from "./alerts";
import { haversine, SAMPLE_LOCATION } from "./facilities";

export const sampleLocation: LocatedPosition = { ...SAMPLE_LOCATION, source: "sample" };
export type Fix = { location: LocatedPosition; at: number; speed?: number };

export function readFix(position: GeolocationPosition, previous?: Fix): Fix {
  const { latitude, longitude, accuracy, speed } = position.coords;
  const location: LocatedPosition = { lat: latitude, lng: longitude, source: "gps", accuracy };
  const at = position.timestamp;
  let kmh = speed !== null && Number.isFinite(speed) && speed >= 0 && accuracy <= 80 ? speed * 3.6 : undefined;
  if (kmh === undefined && previous && accuracy <= 25 && (previous.location.accuracy ?? Infinity) <= 25) {
    const deltaSec = (at - previous.at) / 1000;
    const meters = haversine(previous.location, location) * 1000;
    if (deltaSec >= 1 && deltaSec <= 8 && meters > accuracy + (previous.location.accuracy ?? 0)) {
      const computed = meters / deltaSec * 3.6;
      if (computed <= 180) kmh = computed;
    }
  }
  return { location, at, speed: kmh };
}

export function currentLocation(existing?: Fix, detectedAt = Date.now()): Promise<Location> {
  if (existing?.location.source === "gps" && existing.at <= detectedAt && detectedAt - existing.at < 15_000) {
    return Promise.resolve(existing.location);
  }
  const unavailable = { source: "unavailable" } as const;
  if (!navigator.geolocation) return Promise.resolve(unavailable);
  return new Promise((resolve) => {
    // Bound the wait even if a permission prompt stays open.
    const timer = window.setTimeout(() => resolve(unavailable), 2500);
    navigator.geolocation.getCurrentPosition(
      (position) => { clearTimeout(timer); resolve(readFix(position).location); },
      () => { clearTimeout(timer); resolve(unavailable); },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 2200 },
    );
  });
}
