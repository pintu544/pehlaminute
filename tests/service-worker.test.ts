import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const worker = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
function setup(network: typeof fetch, match = vi.fn()) {
  const handlers: Record<string, (event: { request: { url: string; method: string; mode: string }; respondWith: ReturnType<typeof vi.fn> }) => void> = {};
  runInNewContext(worker, {
    self: { addEventListener: (name: string, handler: typeof handlers[string]) => { handlers[name] = handler; },
      location: { origin: "https://demo.test" } },
    fetch: network, Response, URL,
    caches: {
      match,
      open: async () => ({ put: async () => { throw new DOMException("Cache full", "QuotaExceededError"); } }),
    },
  });
  function request(path: string, mode: string) {
    const respondWith = vi.fn<(response: Promise<Response>) => void>();
    handlers.fetch({ request: { url: `https://demo.test${path}`, method: "GET", mode }, respondWith });
    return respondWith.mock.calls[0]?.[0];
  }
  return request;
}

describe("service-worker cache fallback", () => {
  it("serves an online page even when a cache write exceeds quota", async () => {
    const request = setup(async () => new Response("online"));
    const response = await request("/bystander", "navigate");
    expect(response?.status).toBe(200);
    expect(await response?.text()).toBe("online");
  });
  it("serves an online asset even when cache reading and writing fail", async () => {
    const request = setup(async () => new Response("script"), vi.fn().mockRejectedValue("cache unavailable"));
    expect(await (await request("/_next/static/example.js", "cors"))?.text()).toBe("script");
  });
  it("serves a cached page offline and leaves alert API requests untouched", async () => {
    const request = setup(async () => { throw new TypeError("Offline"); }, vi.fn().mockResolvedValue(new Response("cached")));
    expect(await (await request("/dashboard", "navigate"))?.text()).toBe("cached");
    expect(request("/api/alerts", "cors")).toBeUndefined();
  });
});
