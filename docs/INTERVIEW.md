# Interview preparation

Explain in your own words. Run the app first, trace the code and do not memorize an explanation you cannot verify.

1. **Why this project?** Basic uptime dashboards report symptoms but do not explain what to investigate. This prototype connects observed failures to actionable rules and incident state; the Scenario Lab makes the workflow reproducible.
2. **Where is React used?** App components render overview, incidents, lab and service detail. State stores services, filters, and action status. The API client wraps fetch; a 15-second UI poll refreshes backend data.
3. **How is Express organized?** app.js builds middleware/API routing. index.js connects to Mongo and starts monitoring. routes/api.js validates input and exposes REST routes. Errors reach centralized middleware.
4. **How does the worker run?** One async tick finds due live services, probes at most four at a time and waits for completion before scheduling the next tick. Lab services run only on explicit actions.
5. **Why use Mongoose?** It defines schemas, validators and indexes around MongoDB documents. Service, Check and Incident are separate because their lifetimes and query patterns differ.
6. **What prevents duplicate incidents?** Per-process service locks prevent concurrent checks on a service, and an upsert matches an existing open incident. Mongo's partial unique index enforces only one open record per service.
7. **How do you measure availability?** For the past 24 hours, non-down samples divided by total samples. Degraded and redirect count as available; there are no samples before the first check. This is not exact time-based uptime.
8. **What is response time?** Time from starting DNS lookup to receiving HTTP response headers. No measurement on a connection failure. The check does not download a full page.
9. **How do you prevent inappropriate URL targets?** URL syntax validation, HTTP/HTTPS only, fixed default ports, domain name requirement, DNS address checks, pinned public address, no redirect following, timeout and exactly local API exposure. Production requires additional egress controls and auth.
10. **Is this AI?** The diagnosis engine is deterministic rule logic. AI development assistance is separate. Explain actual Code0 usage and how you verified the result.
11. **What is the main limitation?** A response code is not proof of root cause. This local prototype also lacks distributed workers, login, alert delivery and cross-document transactions.
12. **How would you scale it?** Authenticate and isolate tenants, use a durable job queue and worker pool, per-target rate limits, network egress restrictions, transactional or idempotent writes, time-series storage and observed SLOs.
13. **What tests prove behavior?** Unit tests for rules, thresholds and validation; DB-backed integration tests for the failure/recovery cycle and cascade deletion. Your Code0 activity should add another verified improvement.
