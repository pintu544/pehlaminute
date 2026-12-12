# Delivery slices

- [x] Ride monitoring and cancellation. Verify sensor adapter, profiles, three simulations, live trace and the deadline in the browser and tests.
- [x] Alert handoff and offline recovery. Verify alert API, timeline, facility ranking, assign, SMS checksum, reload and reconnect.
- [x] Bystander, evidence and installable shell. Verify emergency action links, QR, offline navigation, evidence labeling and production build.

## Verification

- `npm install` completed. `npm test` passed 40 tests in six files. `npm run build` passed.
- Chromium exercised the production build at desktop and 390 px mobile widths and checked 320 px route layout. It covered all three presets, keyboard cancellation, countdown expiry, an alert from emulated device motion with GPS, cross-browser responder handoff, SMS checksum rejection, QR and call links, offline dashboard reload, and reconnect delivery.
- Fresh reviews led to fixes for GPS freshness, continued movement, trace labels, location retention, storage fallback, clock comparison, and service-worker cache failures.

## Judging edit · approved slices

- [x] **Slice 1 — Judge walkthrough and evidence.** Put the 60-second guide on Ride and make Evidence show reproducible trace timing, guard outcomes and the labeled handoff comparison. Verify calculations with fixture tests and follow the guide in a warm browser session at desktop and phone widths. Fresh reviewer checks evidence wording, edge cases and navigation before close.
- [x] **Slice 2 — Responder and offline handoff.** Refine Hindi-first hierarchy, the accept/assign states and SMS instructions. Verify the production build in a browser from queued alert to copy, decode, reconnect and receipt, then accept and assign. Fresh reviewer checks failure states, keyboard operation and responsive behavior before close.
- [x] **Release checks.** Run `npm test`, `npm run typecheck` and `npm run build`. Record browser and reviewer findings, update README where it describes the changed flow, review the diff and create the local commit.

### Judging edit verification

- The four fixture assertions check the first streaming decision and elapsed fixture time. The full test suite passed 71 tests in six files. Typecheck and production build passed.
- Chromium followed the warm guide at 1280 and 390 px, including the real 15-second countdown, demo acceptance and assignment, Bystander QR and Evidence. At 320 px it verified pothole suppression, the phone-drop check-in and keyboard cancellation.
- Chromium tested offline queueing and reload, full-packet clipboard copy, checksum rejection, manual decoding, reconnect and API receipt, keyboard selection of a different sample facility, and assignment persistence. Additional browser checks covered simulated API rejection, storage failure and clipboard selection fallback. Carrier SMS delivery was outside the browser check.
- Independent Codex reviewers checked each slice because Kiro CLI was signed out. Review led to a mobile shortcut to Ride controls, clearer Hindi timing copy, and responder shortcuts that preserve shared inbox links.
