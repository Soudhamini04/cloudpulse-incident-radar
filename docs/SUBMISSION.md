# Submission guide

1. Extract this project, open CloudPulse in VS Code, and run `npm ci`.
2. Configure local MongoDB or Atlas using the README instructions. Copy .env.example to .env and set your URI privately.
3. Run `npm run dev`. Open http://localhost:5173.
4. Run `npm test`, `npm run build`, and the database integration test after setting TEST_MONGO_URI.
5. Make your initial Git commit using the instructions below, then complete 3–5 genuine Code0 development activities: open docs/CODE0_LOG.md for prompts and verification steps.
6. Review the supplied running-app screenshots; capture fresh screenshots after your own changes and local verification if needed.
7. Fill your actual manual test outcomes and Code0 summary. Read the interview guide and understand the implementation.
8. Push to GitHub.

## GitHub workflow

Create a new public empty repository named `cloudpulse` on your GitHub account. Do not initialize it with a README if you already have these project files.

In the project's VS Code terminal, before your Code0 activities, make a baseline commit:

```bash
git init
git status
git add .
git status
git commit -m "Build CloudPulse MERN incident radar"
git branch -M main

```

Before committing, ensure `.env` and `node_modules` do not appear in the staged list. Commit genuine Code0-driven changes separately to show your workflow (do not invent historical commits). For example, after testing an actual improvement, use `git add server/tests/unit.test.js` and `git commit -m "Add diagnostic boundary test"`. Update and commit the Code0 documentation too.

When your final changes are committed, connect your actual public repository and push:

```bash
git remote add origin https://github.com/YOUR_USERNAME/cloudpulse.git
git push -u origin main
```

Open the GitHub repository in a browser and verify that the README, source, package-lock, screenshots, tests and Code0 summary are visible. Ensure the repository is public, but MongoDB credentials remain private.

## Draft email — replace placeholders

Subject: Software Developer Intern Assessment Submission – Bathula Soudhamini

Dear Arushi Sharma,

Thank you for the opportunity to complete the software development assessment.

I have developed CloudPulse – Intelligent Incident Radar, a MERN stack application for HTTP service monitoring, rule-based incident diagnosis, and recovery tracking. It also includes a Scenario Lab for reproducible incident testing.

GitHub repository: [your actual public repository URL]
Demonstration: [your actual demo link, if available]

The repository contains the setup instructions, architecture, screenshots, testing documentation, known limitations, and my actual Code0 development experience.

I look forward to discussing the implementation and my development approach.

Thanks and regards,
Bathula Soudhamini

Verify everything before sending this email. Do not claim Code0 work or successful tests before performing them.
