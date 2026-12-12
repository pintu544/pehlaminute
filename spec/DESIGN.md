# System design

- A device adapter converts acceleration to g units and attaches fresh GPS speed when available. The pure streaming classifier uses the same input schema for named deterministic fixtures. A clock-based state machine resolves expiry and cancellation.
- The rider prepares an immutable alert packet. A per-inbox browser outbox submits through POST /api/alerts. GET polls and reads the in-memory collection. PATCH accepts an alert or assigns a known fixture facility after acceptance. POST is idempotent by alert ID. Operations use a private, randomly generated inbox key carried in a request header. Sharing uses a fragment so the inbox key stays out of URL requests.
- The dashboard merges local and server state, reconciles retry and acceptance state, and calculates advisory facility rankings from bounds-checked coordinates. A facility fixture represents the Parsa example region only.
- The SMS schema is PM1|id|lat,lng|sev|blood|contact|time|checksum. The checksum is for transmission errors. The PWA worker caches shell assets and pages only.
- Largest risks are missing or paused motion events, false escalations, and volatile storage. Bound them with sensor status, a conservative severity gate, a visible deadline, test fixtures, a retry outbox, and explicit operational limits.
