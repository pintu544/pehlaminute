import type { Metadata } from "next";
import { Bi } from "../../components/chrome";
import { Icon } from "../../components/icons";
import { CANCEL_WINDOW_MS, CHECK_IN_WINDOW_MS } from "../../lib/countdown";
import { thresholds, type Severity } from "../../lib/detection";
import { firstPresetDecision, presets } from "../../lib/presets";

export const metadata: Metadata = { title: "Evidence" };

const outcomes = {
  severe: { hi: "गंभीर", en: "Severe", tone: "red" },
  minor: { hi: "सुरक्षा जाँच", en: "Minor check-in", tone: "amber" },
  none: { hi: "कोई अलर्ट नहीं", en: "No alert", tone: "good" },
} satisfies Record<Severity, { hi: string; en: string; tone: string }>;

const assumedCallSeconds = 60;
const countdownSeconds = CANCEL_WINDOW_MS / 1000;
const seconds = (ms: number) => (ms / 1000).toFixed(1);

function DetectorEvidence() {
  const runs = presets.map((preset) => ({ preset, decision: firstPresetDecision(preset) }));
  const guards = runs.filter(({ preset }) => preset.expected !== "severe");
  const passed = guards.filter(({ preset, decision }) => preset.expected === decision?.severity).length;

  return <div className="evidence-results">
    <section className="panel harness" id="detector-evidence" aria-labelledby="detector-title">
      <div className="panel-top"><h2 id="detector-title"><Bi hi="डिटेक्टर के फैसले" en="Detector decisions"/></h2><span className="tag amber">SYNTHETIC</span></div>
      <p className="muted"><Bi hi="चार ट्रेस, वही स्ट्रीमिंग डिटेक्टर। ट्रेस में झटका लगने और डिटेक्टर के पहले फैसले के बीच का समय दिखाया गया है।"
        en="Four traces replayed through the streaming detector. Time runs from impact to its first decision on the fixture clock."/></p>
      <table className="decision-table" aria-labelledby="detector-title">
        <thead><tr>
          <th scope="col"><Bi hi="ट्रेस" en="Trace"/></th>
          <th scope="col"><Bi hi="अपेक्षित" en="Expected"/></th>
          <th scope="col"><Bi hi="फैसला" en="Observed"/></th>
          <th scope="col"><Bi hi="समय" en="Latency"/></th>
        </tr></thead>
        <tbody>{runs.map(({ preset, decision }) => {
          const observed = decision && outcomes[decision.severity];
          return <tr key={preset.id}>
            <th scope="row"><Bi hi={preset.hi} en={preset.en}/></th>
            <td><Bi hi={outcomes[preset.expected].hi} en={outcomes[preset.expected].en}/></td>
            <td>{observed ? <span className={`tag decision-tag ${observed.tone}`}><Bi hi={observed.hi} en={observed.en}/></span> :
              <Bi hi="फैसला नहीं मिला" en="No decision emitted"/>}</td>
            <td className="mono">{decision ? `${seconds(decision.latencyMs)} s` : "—"}</td>
          </tr>;
        })}</tbody>
      </table>
      <p><strong><Bi hi={`${passed}/${guards.length} सुरक्षा जाँचों में अपेक्षित फैसला`}
        en={`${passed}/${guards.length} guard cases matched expectations (synthetic).`}/></strong></p>
      <p className="muted"><Bi hi={`गड्ढे के ट्रेस में कोई अलर्ट नहीं। फ़ोन गिरने पर ${CHECK_IN_WINDOW_MS / 1000} सेकंड की सुरक्षा जाँच खुलती है। रद्द करने पर कोई अलर्ट नहीं जाता। जवाब न देने पर मामूली डेमो अलर्ट बन सकता है।`}
        en={`The pothole guard expects no alert. The phone-drop guard expects a ${CHECK_IN_WINDOW_MS / 1000}-second check-in. Canceling suppresses the alert. An unanswered check-in can send a minor demo alert.`}/></p>
      <details className="detector-rules">
        <summary><Bi hi="गंभीर फैसले की शर्तें" en="How severe decisions are gated"/></summary>
        <p className="muted" lang="en">Observation starts at {thresholds.spikeG} g. At {thresholds.severeG} g or higher, the detector watches up to 30 seconds for stillness to begin, then confirms it. Severe also requires pre-speed ≥{thresholds.preSpeedKmh} km/h, estimated drop ≥{thresholds.speedDropKmh} km/h and no settled GPS speed above {thresholds.stoppedSpeedKmh} km/h.</p>
      </details>
    </section>
    <section className="panel handoff-model" aria-labelledby="model-title">
      <div className="panel-top"><h2 id="model-title"><Bi hi="अलर्ट तैयार करने में अनुमानित बचत" en="Illustrative time saved to prepare an alert"/></h2><span className="tag amber">ASSUMED</span></div>
      <p className="muted"><Bi hi={`फ़ोन पर जगह बताने तक ${assumedCallSeconds} सेकंड मानकर तुलना की गई है। ऐप का समय ट्रेस के फैसले और ${countdownSeconds} सेकंड की उलटी गिनती का योग है।`}
        en={`The manual-call baseline assumes ${assumedCallSeconds} s from impact to sharing the location. App time adds the synthetic detection latency and the ${countdownSeconds} s cancel window.`}/></p>
      <dl className="model-results">{runs.filter(({ preset }) => preset.expected === "severe").map(({ preset, decision }) => {
        const severe = decision?.severity === "severe";
        const appSeconds = severe ? decision.latencyMs / 1000 + countdownSeconds : null;
        return <div key={preset.id}>
          <dt><Bi hi={preset.hi} en={preset.en}/></dt>
          <dd>{appSeconds !== null && decision ? <>
            <strong className="mono accent">{(assumedCallSeconds - appSeconds).toFixed(1)} s</strong>
            <span className="model-formula mono">{assumedCallSeconds} − ({seconds(decision.latencyMs)} + {countdownSeconds})</span>
            <span className="english" lang="en">{appSeconds.toFixed(1)} s to prepare · illustrative estimate</span>
          </> : <Bi hi="अनुमान उपलब्ध नहीं" en="Estimate unavailable"/>}</dd>
        </div>;
      })}</dl>
      <p className="muted"><Bi hi="गणना में अलर्ट भेजने, पाने या मदद पहुँचने का समय शामिल नहीं है। तुलना केवल इन दो कृत्रिम ट्रेस पर आधारित है।"
        en="This comparison covers two synthetic traces and excludes transmission, API receipt and response time. The manual-call baseline is an assumption."/></p>
    </section>
  </div>;
}

export default function Page() {
  return <>
    <section className="page-head"><div><h1><Bi hi="साक्ष्य और सीमाएँ" en="Evidence and limits"/></h1><p>थीम 03 · सड़क दुर्घटना में आपातकालीन देखभाल<br/><span lang="en">Theme 03 · Emergency care after a road crash</span></p></div></section>
    <DetectorEvidence/>
    <section className="panel evidence-stats" aria-labelledby="stats-title">
      <h2 id="stats-title"><Bi hi="यह समस्या कितनी बड़ी है?" en="Why this matters"/></h2>
      <dl>
        <div><dt className="mono">46.2%</dt><dd>2024 में सड़क मृत्यु में दोपहिया सवारों की हिस्सेदारी।<small>Two-wheeler occupants’ share of all road deaths in India in 2024.</small></dd></div>
        <div><dt className="mono">36.3 <span>/ 100</span></dt><dd>2024 में हर 100 दुर्घटनाओं पर मौतें।<small>Deaths per 100 reported crashes in 2024.</small></dd></div>
        <div><dt className="mono">AIS-140</dt><dd>निजी दोपहिया इस ट्रैकिंग आदेश के दायरे से बाहर हैं।<small>The Rule 125H tracking and emergency-button order targets specified public service vehicles. Private two-wheelers fall outside that mandate.</small></dd></div>
      </dl>
      <div className="source-links"><a href="https://coers.iitm.ac.in/road-safety-hackathon-2027/">IIT Madras COERS · 2024 figures <Icon name="external" size={15}/></a>
      <a href="https://morth.nic.in/sites/default/files/notifications_document/File3406.pdf#page=4">MoRTH · Vehicle Location Tracking Order <Icon name="external" size={15}/></a></div>
    </section>
      <section className="panel limits">
        <h2><Bi hi="प्रोटोटाइप की सीमाएँ" en="Prototype limits"/></h2>
        <ul>
          <li>Phone motion is a foreground heuristic. Certification and real-crash validation are pending.</li>
          <li>Facilities, beds, ICU and blood-bank flags are sample data. ETA excludes routing, traffic and ambulance availability.</li>
          <li>Alerts reach the demo inbox. There is no 112/108 dispatch integration. The bystander guide provides manual call links.</li>
          <li>Sensor and speech support vary across devices. An unresponsive or closed browser can delay or stop processing.</li>
          <li>Alert delivery is best-effort. The server inbox is volatile, and offline SMS requires a manual send and cellular service.</li>
        </ul>
      </section>
  </>;
}
