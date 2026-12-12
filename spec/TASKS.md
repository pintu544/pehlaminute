# Delivery slices

- [x] Ride monitoring and cancellation. Verify sensor adapter, profiles, three simulations, live trace and the deadline in the browser and tests.
- [x] Alert handoff and offline recovery. Verify alert API, timeline, facility ranking, assign, SMS checksum, reload and reconnect.
- [x] Bystander, evidence and installable shell. Verify emergency action links, QR, offline navigation, evidence labeling and production build.

## Verification

- `npm install` completed. `npm test` passed 40 tests in six files. `npm run build` passed.
- Chromium exercised the production build at desktop and 390 px mobile widths and checked 320 px route layout. It covered all three presets, keyboard cancellation, countdown expiry, an alert from emulated device motion with GPS, cross-browser responder handoff, SMS checksum rejection, QR and call links, offline dashboard reload, and reconnect delivery.
- Fresh reviews led to fixes for GPS freshness, continued movement, trace labels, location retention, storage fallback, clock comparison, and service-worker cache failures.
