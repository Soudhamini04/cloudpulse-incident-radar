# Demo plan (about two minutes)

1. Introduce the practical problem: a status indicator alone cannot explain incident symptoms or record recovery.
2. Show the overview and explain current health versus 24-hour check-sampled availability.
3. In Scenario Lab, create a lab service and choose Service unavailable (HTTP 503).
4. Show diagnosis: "Service unavailable" and the suggested capacity/health-probe/deployment investigation.
5. Choose Request timeout. Show a single open incident and two failing checks.
6. Choose Healthy response. Show the incident resolved and duration/recovery timestamp.
7. Open service history. Show timestamps and response time chart, noting missing response times for failed connections.
8. If available, run a real HTTP check on a public endpoint you have permission to monitor.
9. Explain the architecture and show test output. Mention the known limitation: this is an unauthenticated local single-process prototype, with rule-based hypotheses, not confirmed root cause.

## Capture screenshots

In your actual running browser, capture:
- `docs/dashboard.png`: service inventory and cards.
- `docs/scenario-lab.png`: simulated incident and diagnostic recommendation.
- `docs/incidents.png`: recovered incident and open incident.
- Optional `docs/check-history.png`: response chart and timeline.

Do not capture secrets, Atlas credentials, private endpoints or Code0 login information.
