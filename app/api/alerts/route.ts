import { isIP } from "node:net";
import { validId, validInbox, validateDraft, type Alert } from "../../../lib/alerts";
import { rankFacilities } from "../../../lib/facilities";

export const dynamic = "force-dynamic";
const inboxes = new Map<string, Map<string, Alert>>();
const requests = new Map<string, number>();
const MAX_BODY_BYTES = 8192;
const WINDOW_MS = 60_000;
const REQUESTS_PER_WINDOW = 120;
let activeWindow = -1;
const respond = (body: unknown, status = 200, headers?: Record<string, string>) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
const keyFor = (request: Request) => request.headers.get("X-PM-Inbox");

function rateLimit(request: Request) {
  const now = Date.now();
  const window = Math.floor(now / WINDOW_MS);
  if (window !== activeWindow) {
    requests.clear();
    activeWindow = window;
  }
  // The demo's edge must overwrite or append the verified client address.
  const forwarded = request.headers.get("X-Forwarded-For");
  const address = forwarded?.slice(forwarded.lastIndexOf(",") + 1).trim() ?? "";
  const ip = isIP(address) && (requests.has(address) || requests.size < 4096) ? address : "unknown";
  const count = requests.get(ip) ?? 0;
  if (count >= REQUESTS_PER_WINDOW) {
    const retry = Math.ceil(((window + 1) * WINDOW_MS - now) / 1000);
    return respond({ error: "Too many inbox requests. Try again shortly." }, 429, { "Retry-After": String(retry) });
  }
  requests.set(ip, count + 1);
}

function touchInbox(key: string) {
  const entries = inboxes.get(key);
  if (entries) {
    inboxes.delete(key);
    inboxes.set(key, entries);
  }
  return entries;
}

export function GET(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const key = keyFor(request);
  if (!validInbox(key)) return respond({ error: "An inbox key is required." }, 400);
  return respond({ alerts: [...(touchInbox(key)?.values() ?? [])] });
}

async function readBody(request: Request): Promise<{ payload: unknown } | Response> {
  const length = request.headers.get("Content-Length");
  const oversized = () => respond({ error: "Request body exceeds 8192 bytes." }, 413);
  if (length !== null) {
    if (!/^\d+$/.test(length)) return respond({ error: "Invalid Content-Length." }, 400);
    if (Number(length) > MAX_BODY_BYTES) return oversized();
  }
  const reader = request.body?.getReader();
  if (!reader) return respond({ error: "A JSON body is required." }, 400);
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let body = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {});
        return oversized();
      }
      body += decoder.decode(value, { stream: true });
    }
    return { payload: JSON.parse(body + decoder.decode()) };
  } catch {
    void reader.cancel().catch(() => {});
    return respond({ error: "Invalid JSON body." }, 400);
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const key = keyFor(request);
  if (!validInbox(key)) return respond({ error: "An inbox key is required." }, 400);
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const draft = validateDraft(body.payload);
  if (!draft) return respond({ error: "Invalid alert packet." }, 400);
  let entries = touchInbox(key);
  if (!entries) {
    entries = new Map();
    inboxes.set(key, entries);
    if (inboxes.size > 100) inboxes.delete(inboxes.keys().next().value!);
  }
  const existing = entries.get(draft.id);
  if (existing) return respond(existing);
  const alert: Alert = { ...draft, sentAt: Date.now() };
  entries.set(alert.id, alert);
  if (entries.size > 50) entries.delete(entries.keys().next().value!);
  return respond(alert, 201);
}

export async function PATCH(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const key = keyFor(request);
  if (!validInbox(key)) return respond({ error: "An inbox key is required." }, 400);
  const result = await readBody(request);
  if (result instanceof Response) return result;
  const body = result.payload;
  if (!body || typeof body !== "object" || !("id" in body) || !validId(body.id) || !("action" in body)) {
    return respond({ error: "Invalid action." }, 400);
  }
  const alert = touchInbox(key)?.get(body.id);
  if (!alert) return respond({ error: "Alert unavailable in this server process." }, 404);
  if (body.action === "accept") {
    alert.acceptedAt ??= Math.max(alert.sentAt ?? 0, Date.now());
  } else if (body.action === "assign") {
    const id = "facilityId" in body ? body.facilityId : null;
    if (!alert.acceptedAt) return respond({ error: "Accept the alert first." }, 409);
    if (alert.facilityId && alert.facilityId !== id) return respond({ error: "Alert already assigned." }, 409);
    if (alert.location.source === "unavailable" ||
        !rankFacilities(alert.location, alert.severity).some((facility) => facility.id === id)) {
      return respond({ error: "Unknown sample facility." }, 400);
    }
    alert.facilityId = id as string;
    alert.assignedAt ??= Math.max(alert.acceptedAt, Date.now());
  } else {
    return respond({ error: "Unknown action." }, 400);
  }
  return respond(alert);
}
