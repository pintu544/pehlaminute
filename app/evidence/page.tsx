import type { Metadata } from "next";
import { Bi } from "../../components/chrome";
import { Icon } from "../../components/icons";
import { classify, thresholds } from "../../lib/detection";
import { presets, presetSamples } from "../../lib/presets";

export const metadata: Metadata = { title: "Evidence" };

export default function Page() {
  return <>
    <section className="page-head"><div><h1><Bi hi="साक्ष्य और सीमाएँ" en="Evidence and limits"/></h1><p>थीम 03 · सड़क दुर्घटना में आपातकालीन देखभाल<br/><span lang="en">Theme 03 · Emergency care after a road crash</span></p></div></section>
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
    <div className="evidence-grid">
      <section className="panel harness">
        <div className="panel-top"><h2><Bi hi="गलत अलार्म जाँच" en="False-alarm harness"/></h2><span className="tag amber">SIMULATED</span></div>
        <p className="muted">Four synthetic traces replay through the shared classifier.</p>
        <ul>{presets.map((preset) => {
          const result = classify(presetSamples(preset));
          return <li key={preset.id}><div><strong><Bi hi={preset.hi} en={preset.en}/></strong><span className="mono">{result.peakG.toFixed(1)} g · {result.speedDropKmh ?? "unknown"} km/h drop · {result.still ? "still" : "moving"}</span></div>
            <span className={`tag ${result.severity === "severe" ? "red" : result.severity === "minor" ? "amber" : "good"}`}>{result.severity === "severe" ? "15 s COUNTDOWN" : result.severity === "minor" ? "60 s CHECK-IN" : "NO ALERT"}</span></li>;
        })}</ul>
        <p className="muted">Observation starts at {thresholds.spikeG} g. At {thresholds.severeG} g or higher, the detector watches up to 30 seconds for stillness to begin, then confirms it. Severe also requires pre-speed ≥{thresholds.preSpeedKmh} km/h, estimated drop ≥{thresholds.speedDropKmh} km/h and no settled GPS speed above {thresholds.stoppedSpeedKmh} km/h. Other hard impacts prompt a check-in.</p>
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
    </div>
  </>;
}
