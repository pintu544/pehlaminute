"use client";

import { useRef, useState } from "react";
import type { Alert } from "../lib/alerts";
import { encodeSms, smsSegments } from "../lib/sms";
import { Bi } from "./chrome";
import { Icon } from "./icons";

export function SmsPanel({ alert, online, persisted, onDecode }: {
  alert: Alert;
  online: boolean;
  persisted: boolean;
  onDecode?: () => void;
}) {
  const [message, setMessage] = useState("");
  const text = useRef<HTMLTextAreaElement>(null);
  const smsText = encodeSms(alert);
  const recipient = alert.source === "simulated" ? "" : alert.profile.contact;
  const ios = typeof navigator !== "undefined" && /iP(?:hone|ad|od)|Macintosh.*Mobile/.test(navigator.userAgent);
  const sms = `sms:${recipient}${ios ? "&" : "?"}body=${encodeURIComponent(smsText)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(smsText);
      setMessage("पैकेट कॉपी हुआ / Packet copied. Paste it into an SMS or the decoder.");
    } catch {
      text.current?.focus();
      text.current?.select();
      setMessage("पैकेट चुना गया / Use your device’s Copy action.");
    }
  }

  return <section className="sms-panel" aria-labelledby="sms-heading">
    <h3 id="sms-heading" tabIndex={-1}><Bi hi="ऑफ़लाइन SMS पैकेट" en="Offline SMS packet"/></h3>
    <div className="sms-delivery" role="status">
      {alert.sentAt ? <p className="status-note"><Bi hi="डेमो सर्वर को अलर्ट मिला" en="Demo API received the alert."/></p> :
        <>
          {alert.deliveryError ? <div className="status-note error">
            <Bi hi="डेमो सर्वर ने अलर्ट अस्वीकार किया। SMS विकल्प इस्तेमाल करें।"
              en="API rejected the alert. Automatic retry has stopped. Use the manual SMS option."/>
            <small lang="en">{alert.deliveryError}</small>
          </div> : <p className="status-note"><Bi
            hi={online ? "अलर्ट कतार में है। ऐप खुला रहने पर फिर कोशिश होगी।" : "डेटा बंद है। ऐप खुला रखें। कनेक्शन लौटने पर फिर कोशिश होगी।"}
            en={online ? "Queued for API receipt. The app retries while it stays open." : "Offline. Keep the app open so it can retry when data returns."}
          /></p>}
          <p className={persisted ? "muted" : "status-note error"}><Bi
            hi={persisted ? "प्रति इस ब्राउज़र में सहेजी गई है।" : "ब्राउज़र में सहेज नहीं पाए। टैब छोड़ने से पहले पैकेट कॉपी करें।"}
            en={persisted ? "A copy is saved in this browser." : "Browser storage is unavailable. Copy the packet before leaving or reloading this tab."}
          /></p>
        </>}
    </div>
    <p className="muted"><Bi hi="SMS ऐप खोलें या पूरा पैकेट कॉपी करें। भेजने के लिए मोबाइल SMS सेवा चाहिए और आपको खुद भेजना होगा।"
      en="Open SMS or copy the full packet. Carrier SMS service is required. Press Send yourself in the messaging app."/></p>
    {!recipient && <p className="muted"><Bi
      hi={alert.source === "simulated" ? "सिम्युलेटेड पैकेट के लिए टेस्ट नंबर खुद भरें।" : "प्राप्तकर्ता का नंबर खुद भरें।"}
      en={alert.source === "simulated" ? "Simulated packet. Enter a test recipient yourself." : "No recipient is saved. Enter the recipient yourself."}
    /></p>}
    <textarea aria-label="PM1 SMS message" readOnly ref={text} rows={4} value={smsText}/>
    <p className="mono muted">{smsText.length} characters · {smsSegments(smsText)} SMS segment{smsSegments(smsText) === 1 ? "" : "s"}{alert.source === "simulated" ? " · SIMULATED" : ""}</p>
    <div className="button-row">
      <button type="button" className="button secondary" onClick={copy}><Icon name="copy" size={17}/><span><Bi hi="पैकेट कॉपी करें" en="Copy packet"/></span></button>
      <a className="button secondary" href={sms}><Icon name="message" size={17}/><span><Bi hi="SMS ऐप खोलें" en="Open SMS"/></span></a>
      {onDecode ? <button type="button" className="text-link" onClick={onDecode}><span><Bi hi="रिस्पॉन्डर में पैकेट जाँचें" en="Decode in Responder"/></span></button>
        : <a className="text-link" href="/dashboard#decode-packet"><span><Bi hi="रिस्पॉन्डर में पैकेट जाँचें" en="Decode in Responder"/></span></a>}
    </div>
    <p className="inline-status" role="status">{message}</p>
  </section>;
}
