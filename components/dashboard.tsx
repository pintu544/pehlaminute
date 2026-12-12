"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatLatency, type Alert } from "../lib/alerts";
import { changeAlert, hasOutboxStorage, useAlertFeed } from "../lib/browser-store";
import { rankFacilities } from "../lib/facilities";
import { decodeSms } from "../lib/sms";
import { Bi } from "./chrome";
import { Icon } from "./icons";
import { SmsPanel } from "./sms-panel";

const time = (at: number) => new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
}).format(at);

function focusSection(id: string) {
  document.getElementById(id)?.focus();
}

function handoffState(alert: Alert) {
  if (alert.assignedAt) return { hi: "केंद्र तय", en: "Assigned", tone: "good" };
  if (alert.acceptedAt) return { hi: "स्वीकृत", en: "Accepted", tone: "good" };
  if (alert.sentAt) return { hi: "नया अलर्ट", en: "New alert", tone: "amber" };
  if (alert.deliveryError) return { hi: "सर्वर ने अस्वीकार किया", en: "API rejected", tone: "red" };
  return { hi: "कतार में", en: "Queued", tone: "amber" };
}

function severityLabel(severity: Alert["severity"]) {
  return severity === "minor"
    ? { hi: "मामूली असर (अनुमान)", en: "Minor estimate", tone: "amber" }
    : { hi: "गंभीर असर (अनुमान)", en: "Severe estimate", tone: "red" };
}

function Timeline({ alert }: { alert: Alert }) {
  const steps: { hi: string; en: string; at: number | undefined }[] = [
    { hi: "पहचान", en: "Classified", at: alert.detectedAt },
    { hi: "उलटी गिनती", en: "Countdown", at: alert.countdownAt },
    { hi: "सर्वर को मिला", en: "API received", at: alert.sentAt },
    { hi: "स्वीकार", en: "Accepted", at: alert.acceptedAt },
    { hi: "केंद्र तय", en: "Assigned", at: alert.assignedAt },
  ];
  return <ol className="timeline" aria-label="अलर्ट की समयरेखा / Alert timeline">{steps.map(({ hi, en, at }) =>
    <li key={en} className={at ? "complete" : ""}>
      <span className="timeline-node" aria-hidden="true">{at && <Icon name="check" size={12}/>}</span>
      <div><Bi hi={hi} en={en}/>{at ? <time className="mono" dateTime={new Date(at).toISOString()}>{time(at)}</time> :
        <small><Bi hi="बाकी" en="Pending"/></small>}</div>
    </li>,
  )}</ol>;
}

function DecodeTester() {
  const [packet, setPacket] = useState("");
  const [decoded, setDecoded] = useState<ReturnType<typeof decodeSms>>();
  const [error, setError] = useState("");
  function decode(event: FormEvent) {
    event.preventDefault();
    try { setDecoded(decodeSms(packet)); setError(""); }
    catch (failure) { setDecoded(undefined); setError((failure as Error).message); }
  }

  return <section className="panel decoder" aria-labelledby="decode-title">
    <div className="section-title"><span className="section-icon"><Icon name="message"/></span><h2 id="decode-title"><Bi hi="SMS पैकेट जाँचें" en="SMS packet decoder"/></h2></div>
    <form onSubmit={decode}>
      <label htmlFor="decode-packet"><Bi hi="SMS या PM1 पैकेट पेस्ट करें" en="Paste the SMS or PM1 packet"/></label>
      <p className="muted" id="decode-help"><Bi hi="पूरा संदेश या PM1 पंक्ति पेस्ट करें। जाँच यहीं होती है और इनबॉक्स में अलर्ट नहीं जुड़ता।"
        en="Paste the full message or its PM1 line. Decoding works in this page offline and leaves the inbox unchanged."/></p>
      <textarea id="decode-packet" aria-describedby="decode-help" aria-invalid={Boolean(error)} rows={4} maxLength={340} value={packet}
        onChange={(event) => { setPacket(event.target.value); setDecoded(undefined); setError(""); }} required/>
      <button className="button secondary" type="submit"><span><Bi hi="पैकेट जाँचें" en="Decode packet"/></span><Icon name="arrow" size={17}/></button>
    </form>
    <div role="status">
      {error && <p className="status-note error"><Bi hi="पैकेट पढ़ नहीं पाए। पूरा संदेश दोबारा कॉपी करें।" en={error}/></p>}
      {decoded && <div className="decoded"><strong><Icon name="check" size={16}/> चेकसम सही / Checksum valid</strong>
        <p className="muted"><Bi hi="चेकसम से संदेश की बनावट जँचती है। प्रेषक की पहचान अलग से जाँचें।"
          en="The checksum checks for corruption. Verify the sender separately."/></p>
        <dl className="detail-grid">
          <div><dt><Bi hi="पैकेट" en="Packet"/></dt><dd className="mono">{decoded.id}{decoded.simulated ? " · SIMULATED" : ""}</dd></div>
          <div><dt><Bi hi="गंभीरता" en="Severity"/></dt><dd><Bi {...severityLabel(decoded.severity)}/></dd></div>
          <div><dt><Bi hi="स्थान" en="Position"/></dt><dd>{decoded.unavailable
            ? <Bi hi="स्थान उपलब्ध नहीं" en="Location unavailable"/>
            : <><span className="mono">{decoded.lat}, {decoded.lng}</span><small>{decoded.sample ? "SAMPLE LOCATION" : "GPS · PACKET DATA"}</small></>}</dd></div>
          <div><dt><Bi hi="पहचान का समय" en="Classified"/></dt><dd>{new Date(decoded.detectedAt).toLocaleString("en-IN")}</dd></div>
          <div><dt><Bi hi="रक्त समूह और संपर्क" en="Blood group and contact"/></dt><dd>{decoded.blood} · {decoded.contact || "Unspecified"}</dd></div>
        </dl></div>}
    </div>
  </section>;
}

export function Dashboard() {
  const { inbox, alerts, online, connected } = useAlertFeed(true);
  const [selected, choose] = useState("");
  const [selection, chooseFacility] = useState<{ alert: string; facility: string }>();
  const [pending, setPending] = useState<"accept" | "assign">();
  const [actionStatus, setActionStatus] = useState<{ id: string; action: "accept" | "assign"; text: string; error?: boolean }>();
  const [sharing, setSharing] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [now, setNow] = useState(0);
  const shareInput = useRef<HTMLInputElement>(null);
  const alert = alerts.find((item) => item.id === selected) ?? alerts[0];
  const feedback = actionStatus?.id === alert?.id ? actionStatus : undefined;
  const state = alert && handoffState(alert);
  const detectedAt = alert?.detectedAt;
  const location = alert?.location;
  const ranking = alert && location && location.source !== "unavailable"
    ? rankFacilities(location, alert.severity, (now - alert.detectedAt) / 60_000) : [];
  const facilityId = selection?.alert === alert?.id ? selection?.facility : ranking[0]?.id;
  const assigned = ranking.find((facility) => facility.id === alert?.facilityId);
  const chosenFacility = ranking.find((facility) => facility.id === facilityId);
  const maxKm = Math.max(1, ...ranking.map((facility) => facility.km));
  const maxEta = Math.max(1, ...ranking.map((facility) => facility.eta));
  const shareUrl = inbox ? `${window.location.origin}/dashboard#inbox=${inbox}` : "";

  useEffect(() => {
    if (detectedAt === undefined) return;
    const tick = () => setNow(Date.now());
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [detectedAt]);

  async function advance(action: "accept" | "assign") {
    if (!inbox || !alert || pending) return;
    const id = alert.id;
    choose(id);
    setPending(action);
    setActionStatus(undefined);
    try {
      await changeAlert(inbox, alert, action, action === "assign" ? facilityId : undefined);
      setActionStatus({ id, action, text: action === "accept" ? "अलर्ट स्वीकार किया गया / Alert accepted." : "डेमो असाइनमेंट दर्ज / Demo assignment recorded." });
    } catch (error) {
      setActionStatus({ id, action, error: true, text: error instanceof Error ? error.message : "Action could not be saved. Try again." });
    } finally { setPending(undefined); }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus("लिंक कॉपी हो गया / Dashboard link copied.");
    } catch {
      shareInput.current?.focus();
      shareInput.current?.select();
      setCopyStatus("लिंक चुना गया / Use your device’s Copy action.");
    }
  }

  return <>
    <section className="page-head">
      <div><h1><Bi hi="रिस्पॉन्डर डैशबोर्ड" en="Responder dashboard"/></h1>
        <p><Bi hi="अलर्ट स्वीकारें और डेमो में नमूना केंद्र तय करें। असली आपात सेवा भेजने के लिए फ़ोन करें।"
          en="Accept the alert and assign a sample facility in the demo. Use a phone call for real emergency dispatch."/></p></div>
      <div className="heading-meta">
        <span className={connected ? "tag good" : "tag amber"}><span className="signal-dot"/>{!online ? "OFFLINE · LOCAL INBOX" : connected ? "API CONNECTED · 2 s POLL" : "LOCAL INBOX · SYNC CHECK"}</span>
        <div className="button-row">
          <button type="button" onClick={() => focusSection("decode-packet")} className="button secondary"><Icon name="message" size={17}/><span><Bi hi="SMS पैकेट जाँचें" en="Go to SMS decoder"/></span></button>
          <button type="button" className="button secondary" disabled={!inbox} aria-expanded={sharing} aria-controls="share-dashboard" onClick={() => setSharing(!sharing)}><span><Bi hi="लिंक साझा करें" en="Share dashboard"/></span></button>
        </div>
      </div>
    </section>
    <section id="share-dashboard" hidden={!sharing} className="panel share-panel" aria-label="Share private dashboard link">
      <p>Link holders can view and update this demo inbox. Share it with your test responder.</p>
      <div className="button-row"><input aria-label="Private dashboard link" ref={shareInput} readOnly value={shareUrl}/>
      <button className="button secondary" type="button" onClick={copyLink}><Icon name="copy" size={17}/> कॉपी / Copy link</button></div>
      <p className="inline-status" role="status">{copyStatus}</p>
    </section>

    <div className="dashboard-grid">
      <section className="panel inbox" aria-labelledby="inbox-title">
        <div className="panel-top"><div className="section-title"><span className="section-icon"><Icon name="inbox"/></span><h2 id="inbox-title"><Bi hi="नए अलर्ट" en="Alert inbox"/></h2></div><span className="tag mono">{alerts.length}</span></div>
        {alerts.length ? <ul className="inbox-list">{alerts.map((item) => {
          const itemState = handoffState(item);
          const severity = severityLabel(item.severity);
          return <li key={item.id}>
            <button className="inbox-item" type="button" disabled={Boolean(pending)} aria-pressed={item.id === alert?.id} onClick={() => { choose(item.id); setActionStatus(undefined); }}>
              <span className="inbox-item-top"><strong>{item.profile.name || (item.source === "simulated" ? "सिम्युलेटेड राइड" : "नाम उपलब्ध नहीं")}</strong><time className="mono" dateTime={new Date(item.detectedAt).toISOString()}>{time(item.detectedAt)}</time></span>
              <span>{item.location.source === "unavailable" ? "स्थान उपलब्ध नहीं / Location unavailable" : item.landmark ?? "No sample landmark"} · {item.source === "simulated" ? "SIMULATED" : "DEVICE MOTION"}</span>
              <span className="inbox-item-top"><span className={`tag decision-tag ${severity.tone}`}><Bi {...severity}/></span>
                <span className={`tag decision-tag ${itemState.tone}`}><Bi {...itemState}/></span></span>
            </button>
          </li>;
        })}</ul> : <p className="muted"><Bi hi="अभी कोई डेमो अलर्ट नहीं है।" en="No demo alerts yet."/></p>}
      </section>

      {alert && state ? <div className="dashboard-workspace">
        <section className="panel incident-panel" aria-labelledby="incident-title">
          <div className="panel-top"><div className="section-title"><span className="section-icon red"><Icon name="alert"/></span>
            <h2 id="incident-title"><Bi hi="अलर्ट विवरण" en="Alert detail"/></h2></div>
            <div className="badges"><span className={`tag decision-tag ${severityLabel(alert.severity).tone}`}><Bi {...severityLabel(alert.severity)}/></span><span className="tag">{alert.source === "simulated" ? "SIMULATED" : "DEVICE MOTION"}</span></div>
          </div>
          <div className="incident-location">
            <Icon name="pin" size={20}/>
            {alert.location.source === "unavailable" ? <strong><Bi hi="स्थान उपलब्ध नहीं" en="Location unavailable"/></strong> : <div>
              <strong>{alert.landmark ?? <Bi hi="नज़दीकी नमूना पहचान उपलब्ध नहीं" en="No nearby sample landmark"/>}</strong>
              <p className="mono">{alert.location.lat.toFixed(5)}, {alert.location.lng.toFixed(5)}</p>
              <span className="tag">{alert.location.source === "sample" ? "SAMPLE LOCATION · BIHAR" : `DEVICE GPS${alert.location.accuracy === undefined ? "" : ` · ±${Math.round(alert.location.accuracy)} m reported`}`}</span>
              {alert.location.source === "gps" && alert.landmark && <small className="muted"><Bi hi="पास की पहचान नमूना सूची से है।" en="The nearby landmark comes from the sample list."/></small>}
            </div>}
          </div>
          <div className="incident-action">
            <div>
              <span className={`tag decision-tag ${state.tone}`}><Bi {...state}/></span>
              {assigned && <p><Bi hi="डेमो में नमूना केंद्र तय हुआ" en="Sample facility assigned in the demo"/><strong>{assigned.name}</strong></p>}
              {!online && <p className="muted"><Bi hi="कार्रवाई दर्ज करने के लिए डेटा कनेक्शन चाहिए।" en="Reconnect to record an acceptance or assignment."/></p>}
              {online && !alert.sentAt && !alert.deliveryError && <p className="muted"><Bi hi="सर्वर को अलर्ट मिलने के बाद स्वीकारें।" en="Accept becomes available after API receipt."/></p>}
              {alert.deliveryError && <button type="button" className="text-link" onClick={() => focusSection("sms-heading")}><span><Bi hi="SMS विकल्प देखें" en="See manual SMS options"/></span></button>}
            </div>
            {!alert.acceptedAt && <button className="button primary" type="button" disabled={!alert.sentAt || Boolean(pending) || !online}
              onClick={() => { void advance("accept"); }}><Icon name="check" size={17}/><span>
                {pending === "accept" ? <Bi hi="स्वीकार दर्ज हो रहा है" en="Accepting alert…" /> : <Bi hi="अलर्ट स्वीकारें" en="Accept alert"/>}
              </span></button>}
            {alert.acceptedAt && !alert.assignedAt && ranking.length > 0 && <button className="button secondary" type="button" onClick={() => focusSection("sample-facilities")}>
              <span><Bi hi="नमूना केंद्र देखें" en="Review sample facilities"/></span><Icon name="arrow" size={17}/>
            </button>}
          </div>
          <div role="status">{feedback?.action === "accept" && <p className={feedback.error ? "status-note error" : "status-note"}>{feedback.text}</p>}</div>
          <Timeline alert={alert}/>
          {alert.severity === "minor" && <p className="status-note">सुरक्षा जाँच से अलर्ट / Check-in escalation</p>}
          <details className="incident-details">
            <summary><Bi hi="राइडर और अलर्ट की जानकारी" en="Rider and alert metrics"/></summary>
            <p className="event-id mono">{alert.id}</p>
            <dl className="detail-grid">
              <div><dt><Bi hi="राइडर" en="Rider"/></dt><dd>{alert.profile.name || "Unspecified"}</dd></div>
              <div><dt><Bi hi="रक्त समूह" en="Blood group"/></dt><dd>{alert.profile.blood}</dd></div>
              <div><dt><Bi hi="आपातकालीन संपर्क" en="Emergency contact"/></dt><dd>{alert.profile.contact || "Unspecified"}</dd></div>
              <div><dt><Bi hi="वाहन" en="Vehicle"/></dt><dd>{alert.profile.vehicle || "Unspecified"}</dd></div>
              <div><dt><Bi hi="अधिकतम झटका" en="Peak impact"/></dt><dd className="mono">{alert.peakG.toFixed(1)} g</dd></div>
              <div><dt><Bi hi="भेजने में समय" en="Classification → API receipt"/></dt><dd className="mono">{alert.sentAt ? formatLatency(alert) : alert.deliveryError ? "API rejected the alert" : "Awaiting API receipt"}</dd></div>
            </dl>
          </details>
        </section>

        <section className="panel facilities" id="sample-facilities" tabIndex={-1} aria-labelledby="facility-title">
          <div className="panel-top"><div className="section-title"><span className="section-icon"><Icon name="hospital"/></span>
            <h2 id="facility-title"><Bi hi="नमूना ट्रॉमा केंद्र" en="Ranked sample trauma facilities"/></h2></div><span className="tag amber">SAMPLE DATA</span></div>
          {ranking.length ? <>
            <div className="facility-actions">
              <div>
                <Bi hi={alert.assignedAt ? "डेमो में तय हुआ केंद्र" : "अभी चुना हुआ नमूना केंद्र"}
                  en={alert.assignedAt ? "Demo assignment" : "Selected sample facility"}/>
                <strong>{assigned?.name ?? chosenFacility?.name}</strong>
              </div>
              {!alert.assignedAt && <button type="button" className="button primary" disabled={!alert.acceptedAt || !facilityId || Boolean(pending) || !online}
                onClick={() => { void advance("assign"); }}><Icon name="hospital" size={17}/><span>
                  {pending === "assign" ? <Bi hi="केंद्र तय हो रहा है" en="Assigning facility…" /> : <Bi hi="केंद्र तय करें" en="Assign facility"/>}
                </span></button>}
            </div>
            {!alert.acceptedAt && <p className="muted"><Bi hi="केंद्र तय करने से पहले अलर्ट स्वीकारें।" en="Accept the alert before assigning a facility."/></p>}
            <div role="status">{feedback?.action === "assign" && <p className={feedback.error ? "status-note error" : "status-note"}>{feedback.text}</p>}</div>
            <p className="muted"><Bi hi="यात्रा का समय अनुमान है। इसमें एम्बुलेंस, ट्रैफ़िक और आगे का ट्रांसफ़र शामिल नहीं है।"
              en="Estimated travel uses straight-line distance × 1.35 at 45 km/h. The sample budget subtracts time since classification and travel from 60 min. Ambulance arrival, traffic and onward transfer are excluded."/></p>
            <fieldset className="facility-list"><legend className="sr-only">नमूना केंद्र चुनें / Choose sample facility</legend>
              {ranking.map((facility) => <label className="facility" key={facility.id}>
                <input type="radio" name="facility" checked={facility.id === (alert.facilityId ?? facilityId)}
                  disabled={Boolean(alert.assignedAt) || Boolean(pending)} onChange={() => chooseFacility({ alert: alert.id, facility: facility.id })}/>
                <span className="facility-body">
                  <span className="facility-title"><strong>{facility.name}</strong>
                    {facility.stabilise && <span className="tag decision-tag good"><Bi hi="प्राथमिक स्थिरीकरण" en="Stabilise nearest"/></span>}
                    {facility.definitive && <span className="tag decision-tag amber"><Bi hi="विशेषज्ञ ट्रॉमा देखभाल" en="Definitive trauma"/></span>}
                  </span>
                  <span className="muted">Level {facility.level} · {facility.beds} sample beds · {facility.icu ? "ICU" : "No ICU"} · {facility.blood ? "Blood bank" : "No blood bank"}</span>
                  <span className="facility-bars">
                    <span><span><Bi hi="दूरी" en="Distance"/><b className="mono">{facility.km.toFixed(1)} km</b></span><span className="bar"><span style={{ width: `${facility.km / maxKm * 100}%` }}/></span></span>
                    <span><span><Bi hi="यात्रा का अनुमान" en="Estimated travel"/><b className="mono">{facility.eta} min</b></span><span className="bar eta"><span style={{ width: `${facility.eta / maxEta * 100}%` }}/></span></span>
                  </span>
                  <span className={facility.overBudget ? "status-note error" : "ranking-reasons"}>
                    {facility.overBudget ? `Over budget · ${Math.ceil(-facility.budgetMinutes)} min over` : `Golden-hour budget · ${Math.floor(facility.budgetMinutes)} min left`}
                  </span>
                  {facility.reasons.length > 0 && <span className="ranking-reasons">{facility.reasons.join(" · ")}</span>}
                </span>
              </label>)}
            </fieldset>
          </> : location?.source === "unavailable"
            ? <p className="status-note error">स्थान उपलब्ध नहीं। / Location unavailable. Add a location through the responder’s usual process before choosing a destination.</p>
            : <p className="status-note">यह स्थान सैंपल क्षेत्र से बाहर है। / This position is outside the Parsa sample area.</p>}
        </section>
        <div className="panel"><SmsPanel key={alert.id} alert={alert} online={online} persisted={hasOutboxStorage(inbox)} onDecode={() => focusSection("decode-packet")}/></div>
      </div> : <section className="panel dashboard-empty"><Icon name="dashboard" size={36}/><h2><Bi hi="अलर्ट का इंतज़ार" en="Waiting for an alert"/></h2>
        <p><Bi hi="राइड पर गंभीर टक्कर चलाएँ या मिला हुआ SMS पैकेट जाँचें।"
          en="Run Severe crash on Ride to send a demo alert, or check a received SMS packet."/></p>
        <a href="/#simulate-crash" className="button secondary"><span><Bi hi="राइड खोलें" en="Open Ride"/></span><Icon name="arrow" size={17}/></a>
      </section>}
      <DecodeTester/>
    </div>
  </>;
}
