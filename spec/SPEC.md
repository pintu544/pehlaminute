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
