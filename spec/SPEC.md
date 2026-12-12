# PehlaMinute requirements

Riders who crash alone can be unable to place an emergency call. The prototype gives riders a foreground motion monitor, responders a test alert inbox, and bystanders instructions they can open from a QR code.

1. The ride screen shall save an editable local rider profile, request motion permission from the arm control, and distinguish live input from each of three simulated fixtures.
2. The classifier shall distinguish severe crash, continued movement after a jolt, and a stationary low-speed drop through the same sample ingestion path.
3. A severe result shall open a bilingual, accessible 15-second cancel window with voice when available. Cancel shall log a false alarm. Expiry shall prepare an alert once.
4. The alert shall record location provenance, landmark, rider profile, impact metrics, and timestamps. The API shall list and ingest alerts, with browser fallback and reconnect retry.
5. The dashboard shall poll for alerts, provide a timeline, rank six sample facilities, and allow accepting and assigning the alert.
6. The bystander route shall give Hindi-first steps, 112/108 links and a real QR. The SMS tools shall encode and validate compact PM1 packets that fit two segments.
7. The PWA shall cache the visited application shell and provide accessible controls. Evidence shall distinguish official numbers, synthetic results, and operational limits.

Rubric mapping: rider need and bystander steps (Impact 25), complete working chain (PoC 20), Hindi cancellation plus responder/SMS handoff (Novelty 10), shared classifier and checksum (Soundness 10), sourced figures and fixtures (Evidence 10), browser constraints and pilot plan (Feasibility 10), demonstrable sequence (Video 10), dependency and cost boundaries (Scale 5).

Bounds: 15 seconds to cancel, ≤2 SMS segments, ≥48 px actions, ≥15 automated tests. Deployment, vendor integration, dispatch, certified detection and live capacity are outside scope.

## Judging edit · approved requirements

- J1. Evidence shall show per-trace synthetic decision latency and expected vs. observed outcomes for the four existing traces. It shall give the number of guard cases that kept their expected outcome, with the denominator and phone-drop check-in behavior visible.
- J2. Evidence shall show illustrative time saved to prepare an alert vs. a manual call in the two severe fixture scenarios. Show the assumed 60-second call baseline, detection latency, 15-second countdown, and omitted delivery time alongside the comparison. Label these values as synthetic or assumed and state the scope of the comparison.
- J3. Ride shall show the timed judge path beside the simulator, with direct access to the following routes and synthetic labels. A warm local run shall fit approximately 60 seconds.
- J4. Responder shall present alert state, location provenance, accept and assign actions, timeline and sample facility choices in a scannable Hindi-first hierarchy with secondary English. Keep controls keyboard-accessible and check representative desktop and mobile widths.
- J5. The SMS handoff shall explain what happens during data loss, what retry needs, how to manually send or copy the packet, and how to decode it in Responder. Surface delivery rejection and storage failure in the relevant states.

Rubric mapping for the edit. Impact and Evidence come from J1–J2, Soundness from the explicit guard outcomes and timing boundaries, PoC from J3–J5, Novelty and Feasibility from the Hindi-first handoff and manual SMS path, and Video from the repeatable walkthrough. No changes to the classifier, API, persistence, dispatch or PM1 protocol are in scope.
