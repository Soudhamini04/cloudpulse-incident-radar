# CloudPulse — Intelligent Incident Radar

**Detect. Diagnose. Recover.**

CloudPulse is a small MERN-stack observability prototype for developers who need more than an up/down indicator. It checks public HTTP endpoints, measures time to response headers, classifies observed symptoms, recommends investigation steps, and records incidents from detection through recovery.

Its distinctive feature is a **rule-based diagnosis engine paired with a Scenario Lab**: a safe, deterministic way to demonstrate failures such as HTTP 503, DNS errors, request timeouts, and latency spikes. The lab never contacts real infrastructure. Recommendations are hypotheses from observable evidence, not AI-generated or verified root-cause findings.

## Features

- Register, view, update and remove monitored services.
- Scheduled live HTTP(S) checks and on-demand checks.
- Health classification: operational, degraded, down or not checked.
- Response-time history and check-sampled availability over the past 24 hours.
- Diagnostic explanations and actionable investigation suggestions.
- Automatic incident creation, deduplication, evidence updates, and recovery.
- Scenario Lab: seven reproducible simulation cases, clearly separated from live monitoring.
- Search, service type/status filtering, incident history, responsive dark UI.
- Input validation, API errors, rate limiting, and public-target safety controls.

## Technology

| Layer | Technology |
|---|---|
| Frontend | React, Vite, CSS, Lucide icons |
| API | Node.js, Express |
| Persistence | MongoDB, Mongoose 9.13.6 |
| Monitoring | Node HTTP/HTTPS, DNS resolution, scheduled async checks |
| Testing | Node test runner, Supertest, separate MongoDB test database |

## Architecture

```mermaid
flowchart TD
  UI[React dashboard] -->|JSON REST API| API[Express routes and validation]
  API --> M[Monitoring service]
  T[Periodic scheduler] --> M
  M --> P[Public HTTP probe]
  M --> L[Deterministic lab observations]
  P --> D[Diagnostic rules]
  L --> D
  D --> I[Incident lifecycle]
  API --> DB[(MongoDB)]
  I --> DB
  M --> DB
```

### Data models

- **Service:** name, fixed URL, type, latency threshold, current health, last diagnosis.
- **Check:** timestamped observation, HTTP status (if obtained), response time, classification, diagnosis. Stored for seven days via a MongoDB TTL index.
- **Incident:** initial/latest diagnosis, severity, starting and recovery timestamps, number of failing observations. A partial unique index allows only one open incident per service.

### Incident lifecycle

1. A live probe or simulated observation enters the diagnostic engine.
2. A healthy 2xx result within the configured threshold is operational.
3. A redirect or latency spike is degraded; an HTTP error or connection failure is down.
4. A nonhealthy result creates or updates an open incident, preserving its initial diagnosis.
5. A healthy result resolves the open incident and stores a recovery timestamp.
6. Another failure after recovery opens a new incident.

The monitoring worker serializes checks per service within a single process. A database-level partial unique index prevents duplicate open incidents.

## Setup and installation

Requirements: Node.js 22.13+, npm, Git, and a running MongoDB Community Server or an Atlas database. Copy the HTTPS repository URL from GitHub’s **Code** menu and replace the placeholder in the clone command. The application was verified on Windows with Node.js 22.13.1 and local MongoDB.

```bash
git clone <your-repository-url> cloudpulse
cd cloudpulse
npm ci
```

If you received the ZIP instead, extract it and open the extracted CloudPulse folder in VS Code, then run `npm ci`.

Create your local environment file:

**Windows PowerShell**

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

**macOS/Linux**

```bash
cp .env.example .env
```

Set `MONGODB_URI` in `.env`. The default uses local MongoDB:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/cloudpulse
PORT=5000
MONITOR_INTERVAL_MS=60000
```

For Atlas, use your own database-user connection string and set the database path to `cloudpulse`. Configure your own IP access in Atlas. If the password contains URL-special characters, URL-encode it. Do not paste your MongoDB password into an AI chat or commit `.env` to Git. The .gitignore intentionally excludes it.

## Run

```bash
npm run dev
```

Open **http://localhost:5173**. The Express API runs on port 5000. Vite proxies API requests locally. Keep PORT=5000 during development (or change the Vite proxy to match).

If the combined development command is not running both processes, open two terminals in the project root and run `npm run dev:api` in one and `npm run dev:web` in the other. Check `http://localhost:5000/api/health` for database connectivity.

Production build (local):

```bash
npm run build
npm start
```

Open **http://localhost:5000**. The server serves the built React application. This is a local, single-user prototype, not an authenticated public service.

## Demonstration workflow

1. Open Scenario Lab and click **Create lab service**. A healthy simulated check is persisted.
2. Choose **Service unavailable**: an HTTP 503 symptom creates a critical incident.
3. Choose **Request timeout**: the same incident is updated rather than duplicated; its opening diagnosis remains available.
4. Open Incidents to inspect the count, latest diagnosis, suggested action and incident duration.
5. Return to Scenario Lab and choose **Healthy response**. The incident resolves, and its recovery timestamp is recorded.
6. Open the service's check history to examine observations and response-time trends.
7. Optionally register a live public health URL you have permission to monitor. Run a check and compare with the lab.

### Screenshots

Screenshots from browser verification with MongoDB-backed **simulated lab services**. These examples demonstrate the incident workflow, not real external service outages.

![Service overview showing healthy, degraded and down lab services](docs/dashboard.png)

![Scenario Lab with rule-based failure explanations](docs/scenario-lab.png)

[Incident history](docs/incidents.png) · [Check history and response-time chart](docs/check-history.png) · [Mobile layout](docs/mobile.png)

[Recording checklist](docs/DEMO.md) contains a short end-to-end demonstration script. 

## REST API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | Database connectivity |
| GET | /api/services | Services and 24-hour metrics |
| POST | /api/services | Register service |
| PUT | /api/services/:id | Edit name/latency threshold |
| DELETE | /api/services/:id | Delete service and its check/incident history |
| POST | /api/services/:id/check | Run a health check |
| POST | /api/services/:id/scenario | Set a lab simulation and check |
| GET | /api/services/:id/checks | Latest 60 observations |
| GET | /api/incidents?status=open | List incidents; status optional |

Live service example:

```json
{
  "name": "Public API",
  "mode": "live",
  "url": "https://example.com/health",
  "thresholdMs": 800
}
```

Lab example:

```json
{
  "name": "Checkout Lab",
  "mode": "lab",
  "thresholdMs": 800
}
```

For `POST /api/services/:id/scenario`, send `{"scenario":"unavailable"}`. See `server/services/diagnose.js` for all scenario names.

Errors use JSON `{"error":"Readable message"}` with HTTP 400, 404, 409, 429, 500 or other appropriate status.

## Testing

```bash
npm test
npm run build
```

Unit/API validation tests cover threshold boundaries, HTTP status classification, timeout/DNS handling, lab diagnosis, sample statistics, URL validation, private IP safety, invalid JSON and invalid IDs.

For real database integration testing, configure **a separate database ending in `_test`**, e.g.:

```dotenv
TEST_MONGO_URI=mongodb://127.0.0.1:27017/cloudpulse_test
```

Then run:

```bash
npm run test:integration
```

The integration suite verifies the complete API lifecycle, incident recurrence after recovery, repeated-failure deduplication, and concurrent requests. It uses a separate database and removes only its own records. Without TEST_MONGO_URI, database-dependent tests are skipped.

### Verification results

| Check | Result |
|---|---|
| Unit and API validation tests | **14 passed, 0 failed** |
| Real MongoDB integration tests | **4 passed, 0 failed, 0 skipped** |
| Production frontend build | **Successful** |
| Dependency audit after Mongoose upgrade | Code0's audit reported **0 vulnerabilities**, down from 2 critical findings |
| Local application | Express connected to MongoDB; React dashboard and simulated HTTP 503 diagnosis verified |

The database suite was independently run on my Windows development machine using a separate `cloudpulse_test` database. External live monitoring has not been independently validated in the recorded test results.

See [manual test plan](docs/TESTING.md) for user workflows and the actual test record.

## Code0 development experience

Development began with AI-assisted scaffolding. I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) to review the architecture, strengthen test coverage and remediate dependency vulnerabilities. I reviewed its recommendations and verified the changes through local tests and builds.

| Activity | Code0 contribution | Independent verification and outcome |
|---|---|---|
| Architecture review and scope prioritization | Analyzed the MERN application and identified authentication, multi-document transaction consistency and missing test coverage as improvement opportunities. | Reviewed the recommendations and chose to prioritize test coverage for the local prototype; authentication and transactions remain documented future improvements. |
| Automated testing and debugging | Expanded tests for latency boundaries, invalid service inputs, incident recurrence, repeated failures and concurrent health-check requests. | Ran 14 unit/API tests and four MongoDB-backed integration tests; all passed. Confirmed recurrence, deduplication and concurrency protection. |
| Dependency security remediation | Reviewed the npm audit findings and upgraded Mongoose from version 8 to 9.13.6, updating the dependency lockfile without a broad forced upgrade. | Code0 reported an audit with zero vulnerabilities. I verified the production build and ran all four database integration tests after upgrading, with no failures. |

I kept the scope focused on reliable incident handling and regression testing. Authentication and cross-document transactions are documented as future work. See the [detailed Code0 activity log](docs/CODE0_LOG.md) for the prompts, decisions, results and verification approach.

## Security and known limitations

- The API binds to localhost by default; it does not include authentication, user accounts, or multi-tenant access. Do not expose it publicly unchanged.
- The monitor rejects non-HTTP(S), credentials, nonstandard ports, literal IP addresses, local hostnames, and DNS results that resolve to non-public address ranges. It pins the resolved address and does not follow redirects. These controls reduce SSRF risk but are not a complete production network-security solution; a production version needs egress restrictions and authorization.
- Check duration measures DNS and time to response headers, not full page load or full application correctness. Uptime is the percentage of checks not classified down, not exact wall-clock uptime. Redirects are degraded and count as available. No samples means unknown, not 100%.
- Incident diagnosis is based on one observable symptom; it does not establish confirmed causality.
- Check records expire after about seven days; incident records remain until their service is deleted.
- Scheduler is in-process, best-effort and not designed for multiple replicas or exact interval guarantees. There is no queue or distributed locking.
- A service record, check and incident are separate writes, not one atomic transaction. A sudden process/database failure may leave temporary inconsistent history; production systems need transactional/idempotent processing.
- There are no email alerts, production deployment integrations, secret management or private-network probes.
- Registered live endpoint URLs cannot be changed; add a new service to keep historical metrics meaningful. The dashboard supports up to 20 registered services in this local prototype.
- Do not monitor third-party services without permission.

## Folder structure

```
CloudPulse/
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/                 # React components, styles, API client
├── server/
│   ├── app.js               # Express middleware and routing
│   ├── index.js             # Mongo connection, scheduler, startup
│   ├── errors.js            # Central error handling
│   ├── models/              # Mongoose schemas and indexes
│   ├── routes/              # REST endpoints and validation
│   ├── services/            # HTTP probing, diagnosis, incident orchestration
│   └── tests/               # Unit/API and DB integration tests
├── docs/                    # Demo, testing, Code0 log and interview guide
├── .env.example
├── package.json
└── package-lock.json
```

## Reproducing the demo

See [the demo guide](docs/DEMO.md) for a step-by-step walkthrough of the incident lifecycle.
