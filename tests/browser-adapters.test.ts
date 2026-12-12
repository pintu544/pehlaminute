import { afterEach, describe, expect, it, vi } from "vitest";
import { browserInbox, isPermanentDeliveryError, queueAlert, readLocal, retryQueue, writeLocal } from "../lib/browser-store";
import { type Alert, type AlertDraft } from "../lib/alerts";
import { currentLocation, readFix, sampleLocation } from "../lib/location";

afterEach(() => vi.unstubAllGlobals());

describe("browser adapter fallback", () => {
  it("retains a location obtained just before detection after the 15-second countdown", async () => {
    const location = { lat: 25.9, lng: 85.1, source: "gps" as const, accuracy: 12 };
    const detection = Date.now() - 15_500;
    await expect(currentLocation({ location, at: detection - 2000 }, detection)).resolves.toEqual(location);
  });
  it("marks location unavailable when the last device fix was stale and GPS is absent", async () => {
    vi.stubGlobal("navigator", {});
    const now = Date.now();
    const location = { lat: 13.0, lng: 80.0, source: "gps" as const };
    await expect(currentLocation({ location, at: now - 50_000 }, now)).resolves.toEqual({ source: "unavailable" });
  });
  it("marks location unavailable when the current GPS permission is denied", async () => {
    vi.stubGlobal("window", { setTimeout });
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (_: unknown, reject: () => void) => reject() } });
    await expect(currentLocation()).resolves.toEqual({ source: "unavailable" });
  });
  it("estimates GPS speed only when the displacement exceeds both accuracy radii", () => {
    const position = (longitude: number, timestamp: number) => ({
      coords: { latitude: 0, longitude, accuracy: 10, speed: null }, timestamp,
    }) as GeolocationPosition;
    const first = readFix(position(0, 1000));
    expect(readFix(position(0.0004, 5000), first).speed).toBeCloseTo(40.03, 1);
    expect(readFix(position(0.0001, 5000), first).speed).toBeUndefined();
  });
  it("reads the in-memory draft when a readable storage key cannot be updated", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => "[]",
      setItem: () => { throw new DOMException("Storage full", "QuotaExceededError"); },
    });
    const key = "pm:test-quota";
    expect(writeLocal(key, [{ id: "queued" }])).toBe(false);
    expect(readLocal(key, [])).toEqual([{ id: "queued" }]);
  });

  it("reports the queue as volatile when its original inbox key could not be saved", async () => {
    vi.resetModules();
    const store = await import("../lib/browser-store");
    const data = new Map<string, string>();
    let blockedKey = "pm:room";
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key),
      setItem: (key: string, value: string) => {
        if (key === blockedKey) throw new DOMException("Storage full", "QuotaExceededError");
        data.set(key, value);
      },
    });
    const inbox = store.browserInbox();
    const outbox = `pm:alerts:${inbox}`;
    expect(store.writeLocal(outbox, [])).toBe(true);
    expect(store.hasOutboxStorage(inbox)).toBe(false);

    blockedKey = outbox;
    expect(store.writeLocal("pm:room", inbox)).toBe(true);
    expect(store.hasOutboxStorage(inbox)).toBe(true);
    expect(store.writeLocal(outbox, [{ id: "queued" }])).toBe(false);
    expect(store.hasOutboxStorage(inbox)).toBe(false);
  });
});

describe("alert delivery retry queue", () => {
  it.each([[400, true], [403, true], [413, true], [408, false], [429, false], [500, false]])(
    "treats HTTP %s as permanent: %s", (status, permanent) => {
      expect(isPermanentDeliveryError(status)).toBe(permanent);
    },
  );

  it("stores a terminal 400 error and sends the remaining draft after network and 5xx failures", async () => {
    const connection = { onLine: false };
    const data = new Map<string, string>();
    vi.stubGlobal("navigator", connection);
    vi.stubGlobal("localStorage", { getItem: (key: string) => data.get(key), setItem: (key: string, value: string) => data.set(key, value) });
    vi.stubGlobal("window", { dispatchEvent: vi.fn() });
    const inbox = browserInbox();
    const at = Date.now() - 20_000;
    const first: AlertDraft = {
      id: `SIM-${crypto.randomUUID()}`, source: "simulated", severity: "severe", peakG: 7.8,
      detectedAt: at, countdownAt: at, preparedAt: at + 15_000, speedDropKmh: 48,
      location: sampleLocation, landmark: null, profile: { name: "", vehicle: "", blood: "Unknown", contact: "" },
    };
    const second = { ...first, id: `SIM-${crypto.randomUUID()}`, detectedAt: at + 1 };
    queueAlert(inbox, first);
    queueAlert(inbox, second);

    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ error: "Invalid alert packet." }, { status: 400 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockRejectedValueOnce(new TypeError("Network unavailable"))
      .mockResolvedValueOnce(Response.json({ ...second, sentAt: Date.now() }, { status: 201 }));
    vi.stubGlobal("fetch", fetch);
    connection.onLine = true;
    await retryQueue();
    await retryQueue();
    await retryQueue();
    await retryQueue();

    const outgoing = fetch.mock.calls.map(([, init]) => JSON.parse(init.body as string).id);
    expect(outgoing).toEqual([first.id, second.id, second.id, second.id]);
    expect(readLocal<Alert[]>(`pm:alerts:${inbox}`, [])).toMatchObject([
      { id: second.id, sentAt: expect.any(Number) },
      { id: first.id, deliveryError: "HTTP 400. Invalid alert packet." },
    ]);
  });
});
