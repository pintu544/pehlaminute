"use client";

import { useEffect, useState } from "react";
import { mergeAlerts, validInbox, type Alert, type AlertDraft } from "./alerts";

const ROOM_KEY = "pm:room";
const CHANGE = "pm:alerts";
const memory = new Map<string, string>();
const pendingLocalWrites = new Set<string>();
let retrying: Promise<void> | undefined;
let retryAfter = 0;

export function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = pendingLocalWrites.has(key) ? memory.get(key) : localStorage.getItem(key) ?? memory.get(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    const raw = memory.get(key);
    return raw ? JSON.parse(raw) as T : fallback;
  }
}

export function writeLocal(key: string, value: unknown) {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    localStorage.setItem(key, raw);
    pendingLocalWrites.delete(key);
    return true;
  } catch {
    pendingLocalWrites.add(key);
    return false;
  }
}

export function browserInbox() {
  const existing = readLocal<string | null>(ROOM_KEY, null);
  if (validInbox(existing)) return existing;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  writeLocal(ROOM_KEY, key);
  return key;
}

const storageKey = (inbox: string) => `pm:alerts:${inbox}`;
const localAlerts = (inbox: string) => readLocal<Alert[]>(storageKey(inbox), []).map((alert): Alert =>
  alert.source === "device" && alert.location.source === "sample"
    ? { ...alert, location: { source: "unavailable" }, landmark: null }
    : alert);
export const hasOutboxStorage = (inbox: string) => !pendingLocalWrites.has(storageKey(inbox)) &&
  !(pendingLocalWrites.has(ROOM_KEY) && readLocal(ROOM_KEY, null) === inbox);
function update(inbox: string, updates: Alert[]) {
  const entries = mergeAlerts(localAlerts(inbox), updates);
  writeLocal(storageKey(inbox), entries);
  window.dispatchEvent(new Event(CHANGE));
  return entries;
}

async function api(inbox: string, method: string, payload?: unknown) {
  return fetch("/api/alerts", {
    method, cache: "no-store", signal: AbortSignal.timeout(5000),
    headers: { "X-PM-Inbox": inbox, ...(payload ? { "Content-Type": "application/json" } : {}) },
    body: payload ? JSON.stringify(payload) : undefined,
  });
}

export function queueAlert(inbox: string, draft: AlertDraft) {
  update(inbox, [draft]);
  void retryQueue();
}

export const isPermanentDeliveryError = (status: number) =>
  status >= 400 && status < 500 && status !== 408 && status !== 429;

export function retryQueue() {
  if (retrying || !navigator.onLine || Date.now() < retryAfter) return retrying;
  const inbox = browserInbox();
  const queued = localAlerts(inbox).filter((entry) => !entry.sentAt && !entry.deliveryError).reverse();
  if (!queued.length) return;
  retrying = (async () => {
    for (const draft of queued) {
      try {
        const response = await api(inbox, "POST", draft);
        if (response.ok) {
          const confirmed = await response.json() as Alert;
          const elapsed = Date.now() - draft.detectedAt;
          update(inbox, [{ ...confirmed, latencyMs: elapsed >= 15_000 ? elapsed : undefined }]);
          continue;
        }
        if (isPermanentDeliveryError(response.status)) {
          const result = await response.json().catch(() => null);
          const detail = typeof result?.error === "string" ? ` ${result.error.slice(0, 160)}` : "";
          update(inbox, [{ ...draft, deliveryError: `HTTP ${response.status}.${detail}` }]);
          continue;
        }
        if (response.status === 429) {
          const seconds = Number(response.headers.get("Retry-After"));
          if (Number.isFinite(seconds) && seconds > 0) retryAfter = Date.now() + seconds * 1000;
        }
        break;
      } catch { break; }
    }
  })().finally(() => { retrying = undefined; });
  return retrying;
}

export async function changeAlert(inbox: string, alert: Alert, action: "accept" | "assign", facilityId?: string) {
  const details = { id: alert.id, action, facilityId };
  let response = await api(inbox, "PATCH", details);
  if (response.status === 404) {
    const restored = await api(inbox, "POST", alert);
    if (!restored.ok) throw new Error("The alert could not be restored.");
    if (action === "assign" && alert.acceptedAt) {
      const accepted = await api(inbox, "PATCH", { id: alert.id, action: "accept" });
      if (!accepted.ok) throw new Error("The acceptance could not be restored.");
    }
    response = await api(inbox, "PATCH", details);
  }
  if (!response.ok) throw new Error(response.status === 409 ?
    "The alert changed in another responder view. Check the updated inbox." :
    "The responder server is unavailable. Try again when connected.");
  update(inbox, [await response.json() as Alert]);
}

export function useAlertFeed(isDashboard = false) {
  const [inbox, setInbox] = useState("");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [online, setOnline] = useState(true);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const shared = isDashboard ? params.get("inbox") : null;
    const key = validInbox(shared) ? shared : browserInbox();
    let active = true;
    let polling = false;
    setInbox(key);
    const refresh = () => setAlerts(localAlerts(key));
    const poll = async () => {
      if (polling || !navigator.onLine) return;
      polling = true;
      try {
        const response = await api(key, "GET");
        if (!response.ok) throw new Error("Inbox unavailable");
        const result = await response.json() as { alerts: Alert[] };
        if (active && navigator.onLine) {
          setConnected(true);
          if (result.alerts.length) update(key, result.alerts);
        }
      } catch {
        if (active) setConnected(false);
      } finally { polling = false; }
    };
    const onNetwork = () => {
      setOnline(navigator.onLine);
      if (!navigator.onLine) setConnected(false);
      void retryQueue();
      if (isDashboard) void poll();
    };
    refresh();
    window.addEventListener(CHANGE, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("online", onNetwork);
    window.addEventListener("offline", onNetwork);
    const interval = window.setInterval(() => {
      void retryQueue();
      if (isDashboard) void poll();
    }, 2000);
    onNetwork();
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener(CHANGE, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("online", onNetwork);
      window.removeEventListener("offline", onNetwork);
    };
  }, [isDashboard]);
  return { inbox, alerts, connected, online };
}
