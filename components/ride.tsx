"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { bloodGroups, emptyProfile, formatLatency, prepareAlert, validContact, type AlertDraft, type Profile } from "../lib/alerts";
import { browserInbox, hasOutboxStorage, queueAlert, readLocal, useAlertFeed, writeLocal } from "../lib/browser-store";
import { CANCEL_WINDOW_MS, CHECK_IN_WINDOW_MS, countdown, secondsLeft, type WindowState } from "../lib/countdown";
import { createDetector, motionG, type Detection } from "../lib/detection";
import { currentLocation, readFix, sampleLocation, type Fix } from "../lib/location";
import { presets, presetSamples, type Preset } from "../lib/presets";
import { Bi } from "./chrome";
import { Icon } from "./icons";
import { SmsPanel } from "./sms-panel";

type Reading = { result: Detection; source: AlertDraft["source"]; label: string };
type Incident = { reading: Reading; at: number; duration: number; profile: Profile; fix?: Fix };
type Sensor = "off" | "permission" | "waiting" | "live" | "unavailable" | "denied";
const sensorText: Record<Sensor, string> = {
  off: "OFF / बंद", permission: "REQUESTING PERMISSION", waiting: "WAITING FOR LIVE SAMPLES",
  live: "LIVE MOTION / सेंसर चालू", unavailable: "MOTION UNAVAILABLE", denied: "MOTION PERMISSION DENIED",
};
const PROFILE_KEY = "pm:profile";
const LOG_KEY = "pm:false-alarms";
type CanceledRun = { at: number; source: string; peakG: number };

function JudgeWalkthrough() {
  return <section className="panel judge-guide" aria-labelledby="judge-title">
    <div className="panel-top">
      <h2 id="judge-title"><Bi hi="60 सेकंड में डेमो" en="60-second judge walkthrough"/></h2>
      <span className="tag amber">SIMULATED</span>
    </div>
    <ol className="judge-steps">
      <li><span className="mono">0–20 s</span><div><a href="#simulate-crash"><Bi hi="गंभीर टक्कर चलाएँ" en="Find Severe crash preset"/></a>
        <p><Bi hi="सिम्युलेशन चलाकर काउंटडाउन पूरा होने दें।"
          en={`Run the preset and let the ${CANCEL_WINDOW_MS / 1000}-second countdown expire.`}/></p></div></li>
      <li><span className="mono">20–40 s</span><div><a href="/dashboard"><Bi hi="रिस्पॉन्डर खोलें" en="Open Responder"/></a>
        <p><Bi hi="डेमो अलर्ट स्वीकारें और नमूना केंद्र चुनें।" en="Accept the demo alert and assign a sample facility."/></p></div></li>
      <li><span className="mono">40–50 s</span><div><a href="/bystander"><Bi hi="प्राथमिक मदद देखें" en="Open Bystander"/></a>
        <p><Bi hi="हिंदी निर्देश और QR देखें।" en="Show the Hindi instructions and QR."/></p></div></li>
      <li><span className="mono">50–60 s</span><div><a href="/evidence#detector-evidence"><Bi hi="साक्ष्य देखें" en="Open Evidence"/></a>
        <p><Bi hi="चार ट्रेस के नतीजे और समय का अनुमान देखें।" en="Compare four trace decisions and the time estimate."/></p></div></li>
    </ol>
  </section>;
}

function Trace({ samples, reading }: { samples: number[]; reading?: Reading }) {
  const width = 640;
  const points = samples.map((g, index) => `${index * (width / Math.max(1, samples.length - 1))},${108 - Math.min(g, 9) * 10.6}`);
  const line = points.length > 1 ? points.join(" ") : "0,108 640,108";
  return <div className="trace">
    <div className="trace-title"><span><Icon name="activity" size={16}/> मोशन ट्रेस <span className="quiet">/ Motion trace</span></span><span className="mono">{reading?.source === "simulated" ? "SIMULATED" : samples.length ? "DEVICE" : "NO SAMPLES"}</span></div>
    <div className="trace-body">
      <svg viewBox="0 0 640 128" preserveAspectRatio="none" role="img" aria-label={samples.length ? "Motion sample plot from 0 to 9 g" : "Empty acceleration trace"}>
        <path d="M0 13H640M0 45H640M0 76H640M0 108H640M0 13V108M128 13V108M256 13V108M384 13V108M512 13V108M640 13V108" stroke="currentColor" className="trace-grid" vectorEffect="non-scaling-stroke"/>
        {samples.length > 1 && <polygon points={`0,108 ${line} 640,108`} className="trace-fill"/>}
        <polyline points={line} fill="none" stroke="var(--amber)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      </svg>
      <div className="trace-scale mono" aria-hidden="true"><span>9 g</span><span>6 g</span><span>3 g</span><span>0 g</span></div>
    </div>
  </div>;
}

function warn(checkIn: boolean, remaining?: number) {
  navigator.vibrate?.([250, 120, 250, 120, 500]);
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
  window.speechSynthesis.cancel();
  const hindiVoice = window.speechSynthesis.getVoices().find((voice) => /^hi(?:-|$)/i.test(voice.lang));
  if (hindiVoice) {
    const hindi = new SpeechSynthesisUtterance(remaining ? `${remaining} सेकंड बाकी। मैं ठीक हूँ दबाएँ।` :
      `${checkIn ? "क्या आप ठीक हैं?" : "संभावित दुर्घटना।"} अगर आप ठीक हैं, तो मैं ठीक हूँ दबाएँ।`);
    hindi.voice = hindiVoice;
    hindi.lang = "hi-IN";
    window.speechSynthesis.speak(hindi);
  }
  const english = new SpeechSynthesisUtterance(remaining ? `${remaining} seconds left. Tap I’m OK.` :
    `${checkIn ? "Are you OK?" : "Possible crash."} Tap I’m OK to cancel.`);
  english.lang = "en-IN";
  window.speechSynthesis.speak(english);
}

function stopWarning() {
  navigator.vibrate?.(0);
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

export function Ride() {
  const [profile, setProfile] = useState(emptyProfile);
  const savedProfile = useRef<Profile>(emptyProfile);
  const [profileStatus, setProfileStatus] = useState("");
  const [sensor, setSensor] = useState<Sensor>("off");
  const [armed, setArmed] = useState(false);
  const [gps, setGps] = useState(false);
  const [samples, setSamples] = useState<number[]>([]);
  const trace = useRef<number[]>([]);
  const showingSimulation = useRef(false);
  const [reading, setReading] = useState<Reading>();
  const [status, setStatus] = useState("");
  const [logged, setLogged] = useState<CanceledRun[]>([]);
  const [incident, setIncident] = useState<Incident>();
  const incidentRef = useRef<Incident | undefined>(undefined);
  const stateRef = useRef<WindowState>({ phase: "idle" });
  const warningAt = useRef(0);
  const [seconds, setSeconds] = useState(0);
  const [preparing, setPreparing] = useState(false);
  const [alertId, setAlertId] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const fix = useRef<Fix | undefined>(undefined);
  const activeProfile = useRef(false);
  const { inbox, alerts, online } = useAlertFeed();
  const latest = alerts.find((entry) => entry.id === alertId) ?? (alertId ? undefined : alerts[0]);
  const latencyLabel = latest?.latencyMs === undefined ? "" : `${formatLatency(latest)} classification → API receipt`;
  const checkIn = incident?.reading.result.severity === "minor";

  useEffect(() => {
    const saved = readLocal(PROFILE_KEY, emptyProfile);
    setProfile(saved);
    savedProfile.current = saved;
    setLogged(readLocal(LOG_KEY, []));
    return stopWarning;
  }, []);

  function openReading(next: Reading) {
    setReading(next);
    if (next.result.severity === "none") {
      setStatus(next.source === "simulated"
        ? "सवारी जारी · कोई अलर्ट नहीं / Movement continued. No alert sent."
        : "कोई अलर्ट नहीं / Motion did not meet the escalation criteria.");
      return;
    }
    if (incidentRef.current || activeProfile.current) return;
    const at = Date.now();
    const isCheckIn = next.result.severity === "minor";
    const duration = isCheckIn ? CHECK_IN_WINDOW_MS : CANCEL_WINDOW_MS;
    const current = { reading: next, at, duration, profile: savedProfile.current, fix: fix.current };
    incidentRef.current = current;
    stateRef.current = countdown(stateRef.current, { type: "begin", now: performance.now(), duration });
    warningAt.current = Infinity;
    setIncident(current);
    setSeconds(duration / 1000);
    setStatus("");
    warn(isCheckIn);
  }
  const onReading = useRef(openReading);
  useEffect(() => { onReading.current = openReading; });

  useEffect(() => {
    if (!armed) return;
    const detector = createDetector();
    let lastDraw = 0;
    let lastMotion = 0;
    let watching = true;
    trace.current = [];
    showingSimulation.current = false;
    setSamples([]);
    setReading(undefined);
    const watchdog = window.setInterval(() => {
      if (!lastMotion || performance.timeOrigin + performance.now() - lastMotion > 2500) setSensor("unavailable");
      if (fix.current && Date.now() - fix.current.at > 15_000) setGps(false);
    }, 2600);
    const watch = navigator.geolocation?.watchPosition((position) => {
      if (!watching) return;
      fix.current = readFix(position, fix.current);
      setGps(true);
    }, () => { if (watching) { fix.current = undefined; setGps(false); } },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 12_000 });

    function motion(event: DeviceMotionEvent) {
      const now = performance.timeOrigin + performance.now();
      const g = motionG(event);
      if (g === null) return;
      if (!lastMotion || now - lastMotion > 2500) setSensor("live");
      lastMotion = now;
      if (incidentRef.current || activeProfile.current) return;
      const gpsFix = fix.current;
      const fresh = gpsFix !== undefined && now >= gpsFix.at && now - gpsFix.at <= 3000;
      const result = detector.push({ at: now, g, speedKmh: fresh ? gpsFix.speed : undefined, speedAt: fresh ? gpsFix.at : undefined });
      if (now - lastDraw >= 100) {
        lastDraw = now;
        trace.current = [...trace.current.slice(-59), g];
        if (!showingSimulation.current) setSamples(trace.current);
      }
      if (result) {
        showingSimulation.current = false;
        setSamples(trace.current);
        onReading.current({ result, source: "device", label: "Device motion" });
      }
    }
    window.addEventListener("devicemotion", motion);
    return () => {
      watching = false;
      window.removeEventListener("devicemotion", motion);
      window.clearInterval(watchdog);
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      fix.current = undefined;
    };
  }, [armed]);

  async function toggleRide() {
    if (armed) {
      setArmed(false);
      setSensor("off");
      setGps(false);
      return;
    }
    const motion = window.DeviceMotionEvent as (typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> }) | undefined;
    if (!motion || !window.isSecureContext) {
      setSensor("unavailable");
      setStatus("मोशन सेंसर उपलब्ध नहीं / Live motion needs a compatible phone on HTTPS. The simulator is available.");
      return;
    }
    setSensor("permission");
    try {
      if (motion.requestPermission && await motion.requestPermission() !== "granted") {
        setSensor("denied");
        setStatus("सेंसर की अनुमति दें / Allow motion access in browser settings, or use the simulator.");
        return;
      }
      setStatus("");
      setSensor("waiting");
      setArmed(true);
    } catch {
      setSensor("denied");
      setStatus("मोशन की अनुमति नहीं मिली / Motion permission could not be enabled. Try again or use the simulator.");
    }
  }

  function simulate(preset: Preset) {
    const detector = createDetector();
    const fixture = presetSamples(preset);
    showingSimulation.current = true;
    setSamples(fixture.map((entry) => entry.g));
    for (const sample of fixture) {
      const result = detector.push(sample);
      if (result) openReading({ result, source: "simulated", label: preset.en });
    }
  }

  async function finish(mode: "tick" | "cancel") {
    const active = incidentRef.current;
    if (!active) return;
    const now = performance.now();
    const next = countdown(stateRef.current, { type: mode, now });
    stateRef.current = next;
    if (next.phase === "counting") {
      const remaining = secondsLeft(next, now);
      setSeconds(remaining);
      const milestone = remaining <= 5 ? 5 : remaining <= 10 ? 10 : Infinity;
      if (milestone < warningAt.current) {
        warningAt.current = milestone;
        warn(active.reading.result.severity === "minor", remaining);
      }
      return;
    }
    if (next.phase === "idle") return;
    incidentRef.current = undefined;
    setIncident(undefined);
    stopWarning();
    if (next.phase === "canceled") {
      const entry = { at: Date.now(), source: active.reading.label, peakG: active.reading.result.peakG };
      const updated = [entry, ...readLocal<CanceledRun[]>(LOG_KEY, [])].slice(0, 30);
      setLogged(updated);
      writeLocal(LOG_KEY, updated);
      setStatus("अलर्ट रद्द · गलत अलार्म दर्ज / Canceled. False alarm logged.");
      return;
    }
    activeProfile.current = true;
    setPreparing(true);
    setStatus("अलर्ट तैयार हो रहा है / Preparing alert packet.");
    try {
      const location = active.reading.source === "simulated" ? sampleLocation : await currentLocation(active.fix, active.at);
      const draft = prepareAlert(active.reading.result, active.reading.source, {
        detectedAt: active.at, countdownAt: active.at,
        preparedAt: active.at + Math.floor(performance.now() - next.startedAt),
      }, location, active.profile);
      queueAlert(browserInbox(), draft);
      setAlertId(draft.id);
      setStatus("");
    } catch {
      setStatus("अलर्ट तैयार नहीं हुआ / The demo could not prepare the alert.");
    } finally {
      activeProfile.current = false;
      setPreparing(false);
    }
  }

  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    if (incident && !panel.open) {
      panel.showModal();
      cancelButton.current?.focus();
    }
    if (!incident && panel.open) panel.close();
  }, [incident]);

  useEffect(() => {
    if (!incident) return;
    const tick = () => { void finish("tick"); };
    const interval = window.setInterval(tick, 100);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [incident]);

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const contact = profile.contact.trim().replace(/[ ()-]/g, "");
    if (!validContact(contact)) {
      setProfileStatus("नंबर जाँचें / Enter 7–15 digits, optionally starting with +.");
      return;
    }
    const saved = { ...profile, name: profile.name.trim(), vehicle: profile.vehicle.trim(), contact };
    setProfile(saved);
    savedProfile.current = saved;
    const persisted = writeLocal(PROFILE_KEY, saved);
    setProfileStatus(persisted ? "प्रोफ़ाइल सहेजी गई / Profile saved." :
      "इस टैब तक सीमित / Storage unavailable. Profile kept in this tab only.");
  }

  return <>
    <section className="page-head ride-head">
      <div><h1><Bi hi="राइड सुरक्षा" en="Ride monitor"/></h1>
      <p>संभावित टक्कर पहचानें और मदद तक सूचना पहुँचाएँ।<br/><span lang="en">Detect a possible crash and hand off an alert.</span></p></div>
      <div className="heading-meta"><span className="tag"><span className="signal-dot"/> THEME 03 · EMERGENCY CARE</span><span className={online ? "muted" : "accent"}>{online ? "Prototype · Online" : "Prototype · Offline"}</span>
        <a className="button secondary" href="#arm-ride"><Icon name="power" size={17}/><span><Bi hi="राइड मोड पर जाएँ" en="Go to ride controls"/></span></a>
      </div>
    </section>

    <div className="ride-grid">
      <JudgeWalkthrough/>
      <section className="panel simulations" aria-labelledby="simulation-title">
        <div className="panel-top"><div className="section-title"><span className="section-icon"><Icon name="impact"/></span><h2 id="simulation-title"><Bi hi="दुर्घटना सिम्युलेटर" en="Crash simulator"/></h2></div><span className="tag amber">SIMULATED</span></div>
        <p className="muted sim-note">एक परिदृश्य आज़माएँ। / Run a preset through the same detector as live motion.</p>
        <div className="preset-list">{presets.map((preset) => <button key={preset.id} id={`simulate-${preset.id}`} type="button"
          disabled={preparing || Boolean(incident)} className={`preset preset-${preset.id}`}
          onClick={() => simulate(preset)}>
          <span className="preset-icon"><Icon name={preset.icon} size={22}/></span>
          <span><strong><Bi hi={preset.hi} en={preset.en}/></strong><small>{preset.detail}</small></span>
          <Icon name="arrow" size={17}/>
        </button>)}</div>
        <div className="sim-foot"><Icon name="pin" size={15}/> सैंपल स्थान / Parsa, Bihar sample location</div>
      </section>
      <section className="panel monitor" aria-labelledby="monitor-title">
        <div className="panel-top"><div className="section-title"><span className="section-icon"><Icon name="activity"/></span><h2 id="monitor-title"><Bi hi="राइड मोड" en="Ride mode"/></h2></div><span className={sensor === "live" ? "tag good" : "tag"}><span className="signal-dot"/>{sensorText[sensor]}</span></div>
        <div className="arm-bar">
          <div><strong lang="hi">{armed ? "निगरानी चालू है" : "सेंसर चालू करें"}</strong><p>{armed ? "Keep this screen open during the ride." : "Arm while stopped. Keep this screen open to monitor motion."}</p></div>
          <button id="arm-ride" type="button" className="button primary arm-button" aria-pressed={armed} disabled={sensor === "permission"} onClick={() => { void toggleRide(); }}>
            <Icon name="power"/> <Bi hi={armed ? "राइड बंद करें" : "राइड चालू करें"} en={armed ? "Disarm ride mode" : "Arm ride mode"}/>
          </button>
        </div>
        <Trace samples={samples} reading={reading}/>
        <dl className="monitor-stats">
          <div><dt><Bi hi="अधिकतम झटका" en="Peak impact"/></dt><dd>{reading ? `${reading.result.peakG.toFixed(1)} g` : "—"}</dd></div>
          <div><dt><Bi hi="गति में गिरावट" en="Speed drop proxy"/></dt><dd>{reading?.result.speedDropKmh != null ? `${Math.round(reading.result.speedDropKmh)} km/h` : "—"}</dd></div>
          <div><dt><Bi hi="झटके के बाद स्थिरता" en="Still after peak"/></dt><dd>{reading ? reading.result.still ? "हाँ / Yes" : "नहीं / No" : "—"}</dd></div>
        </dl>
        <div className="monitor-foot"><span><Icon name="pin" size={15}/> {gps ? "GPS fix available" : "GPS unavailable"}</span><span>{reading ? reading.label : "Foreground monitoring"}</span></div>
      </section>

    </div>
    <p className="ride-status" role="status">{status}</p>

    {latest && <section className="panel handoff" aria-labelledby="handoff-title">
      <div className="panel-top"><div className="section-title"><span className="section-icon"><Icon name={latest.sentAt ? "check" : "inbox"}/></span>
        <h2 id="handoff-title"><Bi hi={latest.sentAt ? "डेमो अलर्ट भेजा गया" : latest.deliveryError ? "अलर्ट भेजना विफल" : "अलर्ट कतार में है"}
          en={latest.sentAt ? "Demo alert sent" : latest.deliveryError ? "Alert delivery failed" : "Alert queued"}/></h2></div>
        <span className="tag">{latest.source === "simulated" ? "SIMULATED" : "DEVICE MOTION"}</span></div>
      {latest.severity === "minor" && <p className="status-note">सुरक्षा जाँच से अलर्ट / Check-in escalation · Severity minor</p>}
      <p className="handoff-line"><Icon name="pin" size={17}/> {latest.location.source === "unavailable" ? "स्थान उपलब्ध नहीं / Location unavailable" :
        `${latest.landmark ?? "No fixture landmark nearby"} · ${latest.location.source === "sample" ? "SAMPLE LOCATION" : "DEVICE GPS"}`}
        <span className="mono">{latest.sentAt ? latencyLabel || formatLatency(latest) : latest.deliveryError ? "API rejected the alert" : "Awaiting API receipt"}</span></p>
      <a className="button primary" href="/dashboard">रिस्पॉन्डर खोलें / Open responder dashboard <Icon name="arrow" size={17}/></a>
      <SmsPanel key={latest.id} alert={latest} online={online} persisted={hasOutboxStorage(inbox)}/>
    </section>}

    <div className="ride-lower">
      <section className="panel profile-panel" aria-labelledby="profile-title">
        <div className="section-title"><span className="section-icon"><Icon name="user"/></span><h2 id="profile-title"><Bi hi="राइडर प्रोफ़ाइल" en="Rider profile"/></h2></div>
        <p className="muted">इस ब्राउज़र में सहेजी जाती है और डेमो अलर्ट में जुड़ती है। / Saved in this browser and included in demo alerts. Use test details.</p>
        <form onSubmit={saveProfile} className="profile-form">
          <label><Bi hi="नाम" en="Name"/><input maxLength={60} autoComplete="off" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })}/></label>
          <label><Bi hi="रक्त समूह" en="Blood group"/><select value={profile.blood} onChange={(event) => setProfile({ ...profile, blood: event.target.value as Profile["blood"] })}>
            {bloodGroups.map((blood) => <option key={blood} value={blood}>{blood === "Unknown" ? "अज्ञात / Unknown" : blood}</option>)}
          </select></label>
          <label><Bi hi="आपातकालीन संपर्क" en="Emergency contact"/><input type="tel" autoComplete="off" maxLength={24} value={profile.contact} onChange={(event) => setProfile({ ...profile, contact: event.target.value })}/></label>
          <label><Bi hi="वाहन" en="Vehicle"/><input maxLength={48} autoComplete="off" value={profile.vehicle} onChange={(event) => setProfile({ ...profile, vehicle: event.target.value })}/></label>
          <button className="button secondary" type="submit">प्रोफ़ाइल सहेजें / Save profile <Icon name="check" size={17}/></button>
          <p className="inline-status" role="status">{profileStatus}</p>
        </form>
      </section>

      <div className="lower-stack">
        <section className="panel quick-guide" aria-labelledby="quick-title">
          <div className="section-title"><span className="section-icon"><Icon name="qr"/></span><h2 id="quick-title"><Bi hi="घटनास्थल पर मदद" en="Help at the scene"/></h2></div>
          <p className="muted">हिंदी में प्राथमिक मदद, कॉल और शेयर करने का QR। / Hindi first-aid steps, emergency call links and a shareable QR.</p>
          <a className="button secondary" href="/bystander">मदद गाइड / Bystander guide <Icon name="arrow" size={17}/></a>
        </section>
        <section className="panel false-log" aria-labelledby="log-title">
          <h2 id="log-title"><Bi hi="रद्द किए गए अलर्ट" en="False alarm log"/></h2>
          {logged.length ? <ul>{logged.slice(0, 3).map((entry) => <li key={entry.at}><span>{entry.source} · {entry.peakG.toFixed(1)} g</span><time dateTime={new Date(entry.at).toISOString()}>{new Date(entry.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</time></li>)}</ul> :
            <p className="muted">No canceled alerts on this browser yet.</p>}
        </section>
      </div>
    </div>
    <dialog ref={dialog} className={`countdown-dialog${checkIn ? " check-in" : ""}`} aria-labelledby="countdown-title" aria-describedby="countdown-description"
      onCancel={(event) => { event.preventDefault(); void finish("cancel"); }}>
      {incident && <div className="countdown-content">
        <div className="countdown-top"><Icon name="alert" size={32}/><span className={`tag ${checkIn ? "amber" : "red"}`}>{incident.reading.source === "simulated" ? "SIMULATED" : "DEVICE MOTION"}</span></div>
        <h2 id="countdown-title"><Bi hi={checkIn ? "क्या आप ठीक हैं?" : "संभावित दुर्घटना"} en={checkIn ? "Minor check-in" : "Possible crash detected"}/></h2>
        <p id="countdown-description">समय पूरा होने पर ऐप डेमो अलर्ट तैयार करके भेजने की कोशिश करेगा।<br/>
          <span lang="en">{`After ${incident.duration / 1000} seconds, the app prepares a ${checkIn ? "minor" : "severe"} demo alert and attempts delivery.`}</span></p>
        <div className="timer mono" role="timer" aria-label={`${seconds} सेकंड बाकी / ${seconds} seconds remaining`}>{String(seconds).padStart(2, "0")}</div>
        <span className="sr-only" aria-live="polite" aria-atomic="true">{seconds <= 5 ? "5 सेकंड या कम / 5 seconds or less" : seconds <= 10 ? "10 सेकंड या कम / 10 seconds or less" : ""}</span>
        <div className="countdown-track" aria-hidden="true"><span style={{ width: `${seconds * 100_000 / incident.duration}%` }}/></div>
        <button ref={cancelButton} type="button" className="button cancel-button" onClick={() => { void finish("cancel"); }}><Icon name="check" size={25}/><Bi hi="मैं ठीक हूँ" en="I’m OK · Cancel alert"/></button>
      </div>}
    </dialog>
  </>;
}
