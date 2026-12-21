# Code0 development log — complete with actual evidence

The assessment explicitly requires **3–5 actual Code0 activities**. Do not represent this template or ChatGPT's work as completed Code0 usage. Install Code0 in VS Code, open this project, and work through the activities below. Document what really happened, including suggestions you rejected. If Code0 makes no useful code change, document its review, findings and your verification honestly.

## Activity 1: Understand and review the diagnostic rules

Open `server/services/diagnose.js` and `server/tests/unit.test.js`.

Suggested Code0 prompt:

> Explain how the status classification rules work and review rule order for boundary cases. Suggest one additional focused test covering a case not already covered. Do not rewrite unrelated files.

Independently verify: predict the expected output from each rule, inspect the proposed test, run `npm test` before and after. Example possible improvement: test unusual 2xx response, threshold boundary, or connection failure. Accept only a genuinely useful test.

- Actual prompt:
- What Code0 suggested:
- What I accepted or rejected and why:
- Verification performed and output:
- Final outcome/commit:

## Activity 2: Review API validation and error handling

Open `server/routes/api.js` and `server/errors.js`.

Suggested Code0 prompt:

> Review the service create and edit validation for malformed fields and inappropriate URL or threshold input. Find one meaningful missing test and propose a minimal change. Maintain the same API error format.

Independently verify: test invalid name, invalid threshold, invalid URL, invalid ObjectId using the API or Supertest. Confirm appropriate status and no invalid data saved.

- Actual prompt:
- What Code0 suggested:
- What I accepted or rejected and why:
- Verification performed and output:
- Final outcome/commit:

## Activity 3: Review database lifecycle

Open `server/models/index.js`, `server/services/monitor.js`, and the integration test.

Suggested Code0 prompt:

> Explain how the partial unique index and incident upsert prevent duplicate open incidents. Review the incident recovery lifecycle. Suggest an additional integration test that checks a recurrence after recovery.

Independently verify: add a lab failure twice, recover, then fail again. Inspect the results in the Incidents UI, check the database via Atlas or your integration test, and confirm that there are two incidents total but only one open.

- Actual prompt:
- What Code0 suggested:
- What I accepted or rejected and why:
- Verification performed and output:
- Final outcome/commit:

## Activity 4: Frontend usability review

Open `client/src/main.jsx` and `client/src/styles.css`.

Suggested Code0 prompt:

> Review this UI for accessibility and loading/error states. Propose a small, independently testable improvement without changing the design or adding another dependency.

Independently verify: keyboard navigation, smallest viewport, empty state and API error behavior. Re-run `npm run build` and test the affected workflow.

- Actual prompt:
- What Code0 suggested:
- What I accepted or rejected and why:
- Verification performed and output:
- Final outcome/commit:

## README summary — replace placeholders with actual work

| Task | Code0 assistance | Independently verified | Outcome |
|---|---|---|---|
| Diagnostic rules/testing | [actual] | [actual] | [actual] |
| API validation | [actual] | [actual] | [actual] |
| Database incident lifecycle | [actual] | [actual] | [actual] |
| Frontend usability | [actual] | [actual] | [actual] |

Take screenshots of your actual Code0 conversations if practical, but review them for credentials and private information before adding them to a public repository.
