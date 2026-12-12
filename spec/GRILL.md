# Locked decisions

1. **Who and when?** A two-wheeler rider on a rural road, a person who finds them, and a responder testing a Theme 03 handoff.
2. **What proves the build works?** Severe preset → 15-second countdown → dashboard → accept → assign, plus a canceled run and offline queue recovery.
3. **What runs it?** One npm-managed Next.js application. No paid APIs, maps, or external data at runtime.
4. **How does detection work?** One streaming classifier for phone and fixtures. Credible pre-impact speed and measured stillness gate escalation.
5. **What if input is missing?** Keep monitoring visible, avoid promotion without pre-impact speed, and label sample position when GPS is missing.
6. **What survives loss of data?** Browser outbox and the same-browser dashboard. Retry while open. User-initiated SMS composer.
7. **Who can see the prototype feed?** Tabs in the same browser or a responder with the private dashboard link. Use test profiles.
8. **What do rankings mean?** Fictional facility capabilities and straight-line-based estimates, for the Parsa sample region only.
9. **What is deferred?** Live emergency dispatch, field validation, medical diagnosis, native background sensing, deployment and submission assets.

## Judging edit · approved decisions

1. **Completion evidence.** A judge can follow the existing 60-second demo from Ride to Responder, Bystander and Evidence. A separate offline run shows queueing, manual SMS decode and online retry.
2. **Stack and layout.** Keep the existing Next.js app, visual system and four routes. Put the guided path beside the Ride simulator and the measured replay on Evidence.
3. **Data and migration.** Reuse the four versioned traces. Derive the metrics on render. Existing alerts, browser storage and PM1 messages need no migration.
4. **Environment.** Verify on a local production build, since the service worker is production-only. Commit locally when verification passes.
5. **Detection timing.** Measure from the known fixture impact to the first streaming detector result in fixture time. Keep the Ride classification-to-API-receipt measurement separate.
6. **Guard checks.** Independently expect no alert for the pothole and a minor check-in for the phone drop. A canceled check-in sends nothing. An unanswered check-in can still send a minor demo alert.
7. **Manual call comparison.** Use an explicitly assumed 60 seconds from impact to communicating location on a manual call. Subtract fixture detection and the configured severe countdown, with app transmission overhead excluded and labeled. Treat the difference as an illustrative handoff estimate.
8. **Failure modes.** Explain browser queue persistence, retry while the app is open, and manual SMS with carrier service. Cover server rejection, unavailable local storage and a missing SMS recipient.
9. **Out of scope.** Field evidence, a measured manual-call baseline, new integrations or dependencies, video edits, deployment and push.
