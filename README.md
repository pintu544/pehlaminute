# PehlaMinute · पहला मिनट

IIT Madras Road Safety Hackathon 2027 | Theme 03 · Emergency Care that Saves Crash Victims

**Live demo** · https://pehlaminute.azurewebsites.net · Local: `http://localhost:3000` after `npm start`

## 1. Problem

On a rural road at night, a rider who crashes alone may be unable to call or describe their location. Two-wheeler occupants accounted for 46.2% of India's 2024 road deaths. The nationwide figure was 36.3 deaths per 100 reported crashes. Private two-wheelers fall outside the specified public-service-vehicle tracking and emergency-button mandate. [IIT Madras COERS](https://coers.iitm.ac.in/road-safety-hackathon-2027/) · [MoRTH VLT Order](https://morth.nic.in/sites/default/files/notifications_document/File3406.pdf#page=4)

## 2. Users

- **Two-wheeler rider** who arms the foreground monitor while stopped.
- **Bystander** who opens the Hindi-first guide or scans a printed QR.
- **Test responder** who reviews an alert, understands its location and selects a sample facility.

## 3. Solution

PehlaMinute gives riders a bilingual 15-second cancel window for a severe estimate or a 60-second check-in for a minor estimate. The browser logs cancellations. On expiry the app packages the incident for the demo dashboard. The offline path keeps a local copy and offers a readable SMS the user can send manually.

## 4. How it works

1. **राइड चालू करें / Arm ride mode** requests motion permission when required and starts foreground accelerometer and GPS listeners. GPS provides speed or a conservative estimate from two accurate fixes. The four SIMULATED presets replay through the same detector immediately. The countdown can start as soon as replay finishes because the four-second tumble is represented by fixture timestamps.
2. Observation starts at **3.2 g** with a 650 ms settling period and a two-second fast path. After a peak **≥5.5 g**, the detector keeps monitoring for stillness to begin for up to 30 seconds, then gives an eligible late onset time to confirm. The still tail requires at least eight samples spanning 1.1 seconds, gaps ≤350 ms, at least 80% at ≤0.22 g, and the last three samples still. Severe also requires pre-impact speed **≥18 km/h**, an estimated drop **≥12 km/h**, and a settled GPS speed at or below **8 km/h**. A continuous still tail supplies a zero-speed estimate when settled GPS speed is unavailable. Missing pre-speed, a fresh post-impact GPS speed above 8 km/h, or continued movement after a hard impact leads to a minor check-in. The thresholds are prototype heuristics.
3. Both countdowns use a monotonic deadline. They vibrate and announce the warning at the start and again near 10 and 5 seconds where the browser and device support those cues. **मैं ठीक हूँ / I’m OK · Cancel alert** cancels before expiry. An unanswered minor check-in is sent with severity `minor` and labelled **Check-in escalation**. A device event uses a recent GPS fix or reports **Location unavailable**. Simulated events always show the labelled Parsa, Bihar sample location.
4. The dashboard polls every two seconds. **Stabilise nearest** prioritises a sample facility with beds and, for severe alerts, a blood bank. **Definitive trauma** shows the fastest sample Level 1 or 2 facility with beds, ICU and blood bank. For the severe demo, the first option is Sitalpur at about 15 minutes, and the definitive option is Sonpur at about 51 minutes. Each fictional facility shows `60 min − elapsed since classification − scene-to-facility ETA` and flags arrivals over budget. ETA uses straight-line distance × 1.35 at 45 km/h. Ambulance arrival, traffic and transfer require separate estimates. Facility selection is available within 75 km of the Parsa sample point when a location is present. Acceptance and assignment only update the demo inbox.
5. The SMS starts with a Roman Hindi and English notice and a Google Maps link when coordinates are available. Below it is the PM1 packet with ID, coordinates, severity, blood group, emergency contact, classification time in Unix seconds, and a CRC-16/CCITT-FALSE checksum. `S`/`M` indicate severe/minor, `F` marks sample coordinates, and `U` marks unavailable coordinates with a reserved `0,0` payload and no map link. `SIM-` marks a simulated incident. The full message fits in two GSM-7 segments, with each pipe taking two septets. The decoder accepts the full message or the original bare packet. The user sends the SMS manually through their carrier.

## 5. Demo

**60-second judge path**

| Time | Action |
| --- | --- |
| 0–9 s | On **Ride**, run **गड्ढे का झटका / Pothole false alarm** and see no countdown. Run **फ़ोन गिरना / Phone drop** and tap **मैं ठीक हूँ / I’m OK** on the 60-second check-in. |
| 9–28 s | Run **फिसलती टक्कर / Sliding crash**. It replays four seconds of tumbling, then stillness. Let the 15-second severe countdown expire. Show **Demo alert sent**, **SAMPLE LOCATION** and the **classification → API receipt** time. |
| 28–46 s | Open **Responder** and **Accept alert**. Show **Stabilise nearest**, **Definitive trauma**, and an **Over budget** row. Keep Sitalpur selected and click **Assign facility**. |
| 46–60 s | Open **Bystander** for Hindi first aid, call links and the QR. Open **Evidence** for official figures, synthetic traces and prototype limits. |

Extra checks. Run **Severe crash** and cancel its 15-second window, or let **Phone drop** expire to see **Check-in escalation**. For the offline path, load the production app online once, switch DevTools offline and run **Severe crash**. When **Alert queued** appears, click **कॉपी / Copy packet**. Open **Responder**, paste the full SMS in **SMS packet decoder**, and click **पैकेट जाँचें / Decode packet**. Reconnect and watch the receipt update. The **Share dashboard** link opens the same demo inbox on another browser that reaches the same server process. Use test data and only share the link with your test responder.

## 6. Tech/architecture

- `app/` and `components/` provide the Ride, Responder, Bystander and Evidence routes. The QR is generated locally with `qrcode`. No maps, external runtime fonts or API keys are required.
- `lib/` contains pure detection, timing, PM1 and distance/ranking logic, plus browser adapters for motion, GPS, profile and outbox. `fixtures/` contains versioned sample records and demo coordinates with stable IDs. Fixtures are static and never refresh over user records.
- `/api/alerts` accepts POST packets idempotently, lists alerts over GET, and accepts or assigns over PATCH. All three use the opaque `X-PM-Inbox` header. A share link carries the key in a fragment. The API rejects declared or streamed bodies above 8192 bytes, future classification or countdown timestamps, and peaks outside 0–100 g. The preparation timestamp has a five-second clock-skew allowance. The API allows up to 120 requests per IP per minute. A hosted reverse proxy must supply the verified client address at the end of `X-Forwarded-For`.
- A single process holds up to 50 alerts per inbox and 100 inboxes, evicting the least recently used inbox. For a shared demo, both browsers need to reach the same process. Restarts and multiple independent instances require durable shared storage for reliable handoffs.
- The browser stores a bounded local copy. Network failures, HTTP 408/429 and 5xx responses stay queued for retry while the app is open and online. Other 4xx responses stop retrying and show the API error beside the manual SMS option.
- The production service worker caches public pages and assets and bypasses the alert API. Production ships with a same-origin CSP that allows Next.js inline bootstrap scripts, `nosniff`, a strict origin referrer policy, and same-origin geolocation.

## 7. Evidence & honest limits

| Synthetic trace | What the harness checks |
| --- | --- |
| Moving severe crash | 7.8 g, 48 km/h drop proxy, sustained stillness → 15-second countdown |
| Pothole | 4.5 g, continued movement → no alert |
| Phone drop | 6.3 g, 2 km/h pre-speed, sustained stillness → 60-second minor check-in |
| Sliding crash | 7.8 g, four seconds of tumbling, then sustained stillness → 15-second countdown |

Tests also cover the detector window and GPS downgrade, countdown deadline boundaries, readable PM1 round trips and corruption, location fallback, the two facility recommendations, API guards and retry behavior. The sending browser measures **classification → API receipt**. It includes the 15- or 60-second window, location lookup, queue delay and request round-trip. Impact-to-classification time and real-world response are outside this measurement. The traces are synthetic and establish no field accuracy or health outcome.

Phone sensors are uncertified. Permission, GPS accuracy, speech, vibration and background suspension vary by device. Closing or suspending the page can delay or stop monitoring and delivery. Sample facilities, bed counts, blood banks and ETAs are illustrative. The bystander guide uses Indian first-aid framing and provides manual 112/108 call links. The demo inbox uses a shared link as access control and needs production-grade identity and retention controls before handling real incident data.

## 8. Run/deploy + roadmap, feasibility and cost

Use Node.js 22.12+ or 24 LTS with npm.

```sh
npm install
npm test
npm run typecheck
npm run build
npm start
```

Open `http://localhost:3000`. `npm run dev` runs with hot reload. Service worker registration is enabled on the production build. Use HTTPS for sensor and geolocation access on actual phones. The QR points at the running origin, so a second device must be able to reach that origin.

Start with a supervised fleet, insurer or state road-safety-cell pilot. Validate mounting positions and low-speed cases on consenting rider tests, estimate false alarms per ride-hour, test weak-network delivery, and compare actual handoff time against an observed baseline. A pilot would need consent, durable storage, authenticated responder roles and a verified facility registry. Any ERSS integration needs an approved operating agreement.

The prototype has no paid vendor dependency. Hosting, SMS carrier fees, rider data, field testing and a real dispatch integration may incur costs. Live prototype: https://pehlaminute.azurewebsites.net (Azure F1, cold start possible — warm it before judging).
