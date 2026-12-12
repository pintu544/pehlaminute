import { describe, expect, it, vi } from "vitest";
import { GET, PATCH, POST } from "../app/api/alerts/route";
import { validateDraft } from "../lib/alerts";
import { SAMPLE_LOCATION } from "../lib/facilities";

const now = Date.now();
const draft = {
  id: "SIM-69f432aa-628a-4ebf-9557-06250b21969a", source: "simulated", severity: "severe",
  peakG: 7.8, speedDropKmh: 48, detectedAt: now - 15_000, countdownAt: now - 15_000, preparedAt: now,
  location: { ...SAMPLE_LOCATION, source: "sample" },
  profile: { name: "Demo rider", blood: "O+", contact: "", vehicle: "" },
};
const newRoom = () => crypto.randomUUID().replaceAll("-", "");
function request(key?: string, method = "GET", payload?: unknown, headers?: Record<string, string>) {
  return new Request("http://localhost/api/alerts", {
    method, headers: { ...(key ? { "X-PM-Inbox": key } : {}), ...headers },
    body: payload ? JSON.stringify(payload) : undefined,
  });
}
describe("alert route handlers", () => {
  it("requires a private inbox key and keeps distinct inboxes isolated", async () => {
    expect(GET(request()).status).toBe(400);
    const room = newRoom();
    expect((await POST(request(room, "POST", draft))).status).toBe(201);
    expect(await GET(request(newRoom())).json()).toEqual({ alerts: [] });
  });
  it("preserves sent time and one alert across duplicate submissions", async () => {
    const room = newRoom();
    const created = await POST(request(room, "POST", draft));
    const retry = await POST(request(room, "POST", draft));
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual(await created.json());
    expect((await GET(request(room)).json()).alerts).toHaveLength(1);
  });
  it("requires acceptance before assignment and rejects unavailable destinations", async () => {
    const room = newRoom();
    await POST(request(room, "POST", draft));
    const details = { id: draft.id, action: "assign", facilityId: "sonpur-trauma" };
    expect((await PATCH(request(room, "PATCH", details))).status).toBe(409);
    expect((await PATCH(request(room, "PATCH", { id: draft.id, action: "accept" }))).status).toBe(200);
    expect((await PATCH(request(room, "PATCH", { ...details, facilityId: "unknown" }))).status).toBe(400);
    const assigned = await PATCH(request(room, "PATCH", details));
    expect(await assigned.json()).toMatchObject({ facilityId: "sonpur-trauma", acceptedAt: expect.any(Number), assignedAt: expect.any(Number) });
  });
  it("rejects impossible coordinates and a claimed early countdown", async () => {
    const room = newRoom();
    expect((await POST(request(room, "POST", { ...draft, location: { ...draft.location, lat: 200 } }))).status).toBe(400);
    expect((await POST(request(room, "POST", { ...draft, countdownAt: now }))).status).toBe(400);
  });
  it("requires a full 60 seconds for a minor check-in alert", async () => {
    const room = newRoom();
    const checkIn = { ...draft, severity: "minor", detectedAt: now - 60_000, countdownAt: now - 60_000 };
    expect((await POST(request(room, "POST", { ...checkIn, preparedAt: now - 1 }))).status).toBe(400);
    expect((await POST(request(room, "POST", checkIn))).status).toBe(201);
  });
  it("rejects future timestamps, out-of-range peaks and simulator GPS claims", async () => {
    const room = newRoom();
    const future = Date.now() + 60_000;
    for (const invalid of [
      { ...draft, detectedAt: future, countdownAt: future, preparedAt: future + 15_000 },
      { ...draft, preparedAt: future },
      { ...draft, peakG: 100.01 },
      { ...draft, peakG: -0.01 },
      { ...draft, location: { ...SAMPLE_LOCATION, source: "gps" } },
    ]) expect((await POST(request(room, "POST", invalid))).status).toBe(400);
    expect((await POST(request(room, "POST", { ...draft, peakG: 100 }))).status).toBe(201);
  });
  it("allows small sender clock skew at packet preparation only", () => {
    expect(validateDraft({ ...draft, preparedAt: now + 5000 }, now)).not.toBeNull();
    expect(validateDraft({ ...draft, preparedAt: now + 5001 }, now)).toBeNull();
  });
  it("accepts, but does not rank or assign, a device alert without GPS", async () => {
    const room = newRoom();
    const device = { ...draft, id: draft.id.replace("SIM-", "PM-"), source: "device", location: { source: "unavailable" } };
    expect((await POST(request(room, "POST", { ...device, location: draft.location }))).status).toBe(400);
    const created = await POST(request(room, "POST", device));
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({ location: { source: "unavailable" }, landmark: null });
    expect((await PATCH(request(room, "PATCH", { id: device.id, action: "accept" }))).status).toBe(200);
    expect((await PATCH(request(room, "PATCH", { id: device.id, action: "assign", facilityId: "parsa-health" }))).status).toBe(400);
  });
  it("rejects oversized declared bodies before reading and caps unannounced UTF-8 bytes", async () => {
    const room = newRoom();
    const declared = request(room, "POST", draft, { "Content-Length": "8193" });
    expect((await POST(declared)).status).toBe(413);
    expect(declared.bodyUsed).toBe(false);
    const oversized = { ...draft, unused: "ह".repeat(3000) };
    expect(JSON.stringify(oversized).length).toBeLessThan(8192);
    expect((await PATCH(request(room, "PATCH", oversized))).status).toBe(413);
  });
  it("keeps a recently read inbox when the least recently used inbox is evicted", async () => {
    const headers = { "X-Forwarded-For": "192.0.2.21" };
    const rooms = Array.from({ length: 101 }, newRoom);
    for (const room of rooms.slice(0, 100)) {
      expect((await POST(request(room, "POST", draft, headers))).status).toBe(201);
    }
    expect((await GET(request(rooms[0], "GET", undefined, headers)).json()).alerts).toHaveLength(1);
    expect((await POST(request(rooms[100], "POST", draft, headers))).status).toBe(201);
    expect(await GET(request(rooms[1], "GET", undefined, headers)).json()).toEqual({ alerts: [] });
    expect((await GET(request(rooms[0], "GET", undefined, headers)).json()).alerts).toHaveLength(1);
  });
  it("limits each IP across methods and resets the minute budget", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(Math.ceil(Date.now() / 60_000) * 60_000 + 5000);
      const room = newRoom();
      const headers = { "X-Forwarded-For": "192.0.2.30" };
      for (let i = 0; i < 120; i++) expect(GET(request(room, "GET", undefined, headers)).status).toBe(200);
      const blocked = await POST(request(room, "POST", draft, { "X-Forwarded-For": "192.0.2.32, 192.0.2.30" }));
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get("Retry-After")).toBe("55");
      expect(GET(request(room, "GET", undefined, { "X-Forwarded-For": "192.0.2.31" })).status).toBe(200);
      vi.setSystemTime(Date.now() + 55_000);
      expect(GET(request(room, "GET", undefined, headers)).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });
});
