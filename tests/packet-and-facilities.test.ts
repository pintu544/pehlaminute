import { describe, expect, it } from "vitest";
import { mergeAlerts, type AlertDraft } from "../lib/alerts";
import { haversine, nearestLandmark, rankFacilities, SAMPLE_LOCATION } from "../lib/facilities";
import { decodeSms, encodeSms, smsSegments } from "../lib/sms";

const at = Date.parse("2026-12-12T07:00:00Z");
export const draft: AlertDraft = {
  id: "SIM-69f432aa-628a-4ebf-9557-06250b21969a",
  source: "simulated", severity: "severe", peakG: 7.8, speedDropKmh: 48,
  detectedAt: at, countdownAt: at, preparedAt: at + 15_000,
  location: { ...SAMPLE_LOCATION, source: "sample" }, landmark: "Parsa junction",
  profile: { name: "Demo rider", blood: "AB-", contact: "+919876543210", vehicle: "Demo bike" },
};

describe("PM1 SMS packets", () => {
  it("encodes and verifies a compact, sample-marked round trip", () => {
    const sms = encodeSms(draft);
    expect(sms).toMatch(/^SIMULATED: Durghatna! Madad chahiye\. Possible crash\.\nSAMPLE LOCATION: https:\/\/maps\.google\.com\/\?q=25\.92410,85\.02620\nPM1\|/);
    expect(sms.length).toBeLessThanOrEqual(320);
    expect(smsSegments(sms)).toBeLessThanOrEqual(2);
    expect(decodeSms(sms)).toEqual({
      id: draft.id, lat: SAMPLE_LOCATION.lat, lng: SAMPLE_LOCATION.lng, severity: "severe", sample: true,
      simulated: true, unavailable: false, blood: "AB-", contact: "+919876543210", detectedAt: at,
    });
    const packet = sms.slice(sms.indexOf("PM1|"));
    expect(decodeSms(packet)).toEqual(decodeSms(sms));
    expect(decodeSms(`Forwarded SMS\r\n${sms}\r\nSent via a phone`)).toEqual(decodeSms(packet));
  });
  it("detects checksum tampering", () => {
    expect(() => decodeSms(encodeSms(draft).replace("AB-", "AB+"))).toThrow(/Checksum mismatch/);
  });
  it("rejects malformed or truncated packets", () => {
    expect(() => decodeSms("PM1|missing")).toThrow(/complete PM1/);
    expect(() => decodeSms(encodeSms(draft).slice(0, -5))).toThrow(/complete PM1/);
  });
  it("encodes unknown profile fields and a minor device alert at coordinate bounds", () => {
    const packet = encodeSms({ ...draft, id: draft.id.replace("SIM-", "PM-"), source: "device", severity: "minor",
      location: { lat: -90, lng: 180, source: "gps" }, profile: { ...draft.profile, contact: "", blood: "Unknown" },
    });
    expect(decodeSms(packet)).toMatchObject({ sample: false, simulated: false, severity: "minor", lat: -90, lng: 180, contact: "", blood: "Unknown" });
  });
  it("signals unavailable GPS without a maps link while preserving genuine zero coordinates", () => {
    const device = { ...draft, id: draft.id.replace("SIM-", "PM-"), source: "device", severity: "minor" } as const;
    const unavailable = encodeSms({ ...device, location: { source: "unavailable" } });
    expect(unavailable).toContain("Location unavailable.");
    expect(unavailable).not.toContain("maps.google.com");
    expect(unavailable).toContain("|0.00000,0.00000|MU|");
    expect(decodeSms(unavailable)).toMatchObject({ lat: null, lng: null, unavailable: true, severity: "minor" });
    expect(decodeSms(encodeSms({ ...device, location: { source: "gps", lat: 0, lng: 0 } })))
      .toMatchObject({ lat: 0, lng: 0, unavailable: false });
  });
  it("counts GSM-7 separator overhead at the segment boundary", () => {
    expect(smsSegments("a".repeat(158) + "|")).toBe(1);
    expect(smsSegments("a".repeat(159) + "|")).toBe(2);
    expect(smsSegments("a".repeat(304) + "|")).toBe(2);
    expect(smsSegments("a".repeat(305) + "|")).toBe(3);
  });
});

describe("facility and distance logic", () => {
  it("gives zero distance for the same point", () => {
    expect(haversine(SAMPLE_LOCATION, SAMPLE_LOCATION)).toBe(0);
  });
  it("measures one degree at the equator and is symmetric", () => {
    const a = { lat: 0, lng: 0 };
    const b = { lat: 0, lng: 1 };
    expect(haversine(a, b)).toBeCloseTo(111.195, 2);
    expect(haversine(a, b)).toBe(haversine(b, a));
  });
  it("uses the short arc across the antimeridian", () => {
    expect(haversine({ lat: 0, lng: 179 }, { lat: 0, lng: -179 })).toBeCloseTo(222.39, 1);
  });
  it("puts nearby blood-bank stabilisation ahead of definitive trauma for severe alerts", () => {
    const ranked = rankFacilities(SAMPLE_LOCATION, "severe");
    expect(ranked).toHaveLength(6);
    expect(ranked[0]).toMatchObject({ id: "sitalpur-stabilization", stabilise: true, definitive: false, eta: 15, budgetMinutes: 45 });
    expect(ranked[1]).toMatchObject({ id: "sonpur-trauma", definitive: true, eta: 51, budgetMinutes: 9 });
    expect(ranked[0].reasons.join(" ")).toContain("blood bank");
    expect(ranked[1].reasons.join(" ")).toContain("ICU");
    expect(ranked.every(({ name }) => name.endsWith("(fictional)"))).toBe(true);
  });
  it("accounts for elapsed time and flags definitive care that exceeds the budget", () => {
    const [stabilise, definitive] = rankFacilities(SAMPLE_LOCATION, "severe", 12);
    expect(stabilise).toMatchObject({ budgetMinutes: 33, overBudget: false });
    expect(definitive).toMatchObject({ budgetMinutes: -3, overBudget: true });
    expect(rankFacilities(SAMPLE_LOCATION, "severe", 9)[1]).toMatchObject({ budgetMinutes: 0, overBudget: false });
  });
  it("recommends the closest facility with beds for a minor check-in", () => {
    const [stabilise, definitive] = rankFacilities(SAMPLE_LOCATION, "minor");
    expect(stabilise).toMatchObject({ id: "parsa-health", stabilise: true });
    expect(definitive).toMatchObject({ id: "sonpur-trauma", definitive: true });
  });
  it("avoids suggesting a fixture facility or landmark outside coverage", () => {
    expect(rankFacilities({ lat: 13, lng: 80 }, "severe")).toEqual([]);
    expect(nearestLandmark({ lat: 13, lng: 80 })).toBeUndefined();
  });
  it("finds the closest sample landmark", () => {
    expect(nearestLandmark(SAMPLE_LOCATION)?.name).toBe("Parsa junction");
  });
  it("does not regress confirmed local state on a cold-server merge", () => {
    const assigned = { ...draft, sentAt: at + 15100, acceptedAt: at + 18000, assignedAt: at + 21000, facilityId: "sonpur-trauma" };
    expect(mergeAlerts([assigned], [draft])).toEqual([assigned]);
  });
});
