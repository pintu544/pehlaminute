"use client";

import { useRef, useState } from "react";
import type { Alert } from "../lib/alerts";
import { encodeSms, smsSegments } from "../lib/sms";
import { Bi } from "./chrome";
import { Icon } from "./icons";

export function SmsPanel({ alert, online, persisted = true }: { alert: Alert; online: boolean; persisted?: boolean }) {
  const [message, setMessage] = useState("");
  const text = useRef<HTMLTextAreaElement>(null);
  const smsText = encodeSms(alert);
  const recipient = alert.source === "simulated" ? "" : alert.profile.contact;
  const ios = typeof navigator !== "undefined" && /iP(?:hone|ad|od)|Macintosh.*Mobile/.test(navigator.userAgent);
  const sms = `sms:${recipient}${ios ? "&" : "?"}body=${encodeURIComponent(smsText)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(smsText);
      setMessage("कॉपी हो गया / Packet copied");
    } catch {
      text.current?.focus();
      text.current?.select();
      setMessage("पैकेट चुना गया / Use your device’s Copy action.");
    }
  }

  return <section className="sms-panel" aria-labelledby="sms-heading">
    <h3 id="sms-heading"><Bi hi="ऑफ़लाइन SMS पैकेट" en="Offline SMS packet"/></h3>
    <p className="muted">मोबाइल डेटा न होने पर SMS ऐप खोलें। / Open your SMS app when data is unavailable. Sending is manual and needs SMS service.</p>
    {!alert.sentAt && (alert.deliveryError
      ? <p className="status-note error" role="status">अलर्ट भेजना विफल / Alert rejected ({alert.deliveryError}) Use SMS if needed.</p>
      : <p className="status-note">{online ? "Queued · retrying while this app is open." : persisted ? "Offline · saved in this browser. Retry on reconnection while the app is open." : "Offline · storage unavailable. Keep this tab open to retry, or copy the packet."}</p>)}
    <textarea aria-label="PM1 SMS message" readOnly ref={text} rows={4} value={smsText}/>
    <p className="mono muted">{smsText.length} characters · {smsSegments(smsText)} SMS segment{smsSegments(smsText) === 1 ? "" : "s"}{alert.source === "simulated" ? " · SIMULATED" : ""}</p>
    <div className="button-row">
      <button type="button" className="button secondary" onClick={copy}><Icon name="copy" size={17}/> कॉपी / Copy packet</button>
      <a className="button secondary" href={sms}><Icon name="message" size={17}/> SMS खोलें / Open SMS</a>
    </div>
    <p className="inline-status" role="status">{message}</p>
  </section>;
}
