# Test plan and verification record

## Automated

- `npm test` — unit rules and API validation.
- `npm run build` — ensure production frontend compiles.
- `npm run test:integration` — actual MongoDB lifecycle; configure separate `TEST_MONGO_URI` first.

## Manual workflow

Fill the result column after performing each check in your own running application.

| Test | Steps | Expected | Your result |
|---|---|---|---|
| Create lab | Scenario Lab → Create lab service | Healthy lab record persisted | Pending |
| Failure | Choose HTTP 503 | Down status; one critical incident | Pending |
| Dedupe | Choose timeout and server error | Same open incident; count increments; initial diagnosis preserved | Pending |
| Recovery | Choose Healthy response | Incident resolved with recovery timestamp | Pending |
| Recurrence | Fail again after recovery | New open incident; older resolved incident retained | Pending |
| Slow | Choose latency spike | Degraded status / warning incident | Pending |
| Search | Search for name then nonexistent name | Matching row then empty state | Pending |
| Status filter | Select Down | Only down services visible | Pending |
| Details | Open a lab service | Latest check, diagnosis, and recorded chart/timeline | Pending |
| Edit | Edit name, latency threshold | Saved values persist after refresh | Pending |
| Delete | Confirm service deletion | Service and its history removed | Pending |
| Invalid target | Add http://127.0.0.1 | Validation rejects request | Pending |
| Invalid threshold | Send thresholdMs: 99 via API | 400, no service created | Pending |
| Live check | Register permitted public endpoint, Run check | Genuine observation stored or meaningful network diagnosis | Pending |
| API failure | Stop backend then refresh | Readable connection error, no fake data | Pending |
| Persistence | Restart app with same MongoDB | Existing services, checks and incidents retained | Pending |
| Responsive UI | Inspect at ~375px width | Navigation, panels and buttons usable | Pending |

## Verification record for starter implementation

- Node unit/API tests: 11 passed.
- Vite production build: succeeded.
- MongoDB-backed integration: 1 passed against an isolated MongoDB 7.0.24 instance (create, repeated failure, recovery, metrics, edit, deletion).
- Browser interaction test: passed on the running MongoDB-backed application (create lab, simulate 503 and timeout, recover, view details, filter search, render mobile viewport).
- Found and fixed during browser test: creating a lab service initially opened a detail drawer which blocked the scenario buttons. It now leaves the user on the lab workflow.
- Screenshots show actual records produced by simulated scenarios, not external monitoring or real outages.
- External live endpoint networking has not been verified in this environment; perform that manual test against a public endpoint you control.
- Your own Code0 changes and local environment still need independent verification.
