# TutorFlow Dashboard

[![CI](https://github.com/Nishitadoval/tutorflow-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/Nishitadoval/tutorflow-dashboard/actions/workflows/ci.yml)

Live demo: https://tutorflow-dashboard.vercel.app (demo data only)

The human-facing companion to [tutorflow-mcp](https://github.com/Nishitadoval/tutorflow-mcp) — an Angular
21 dashboard for the same tutoring data an AI agent manages through MCP.
Same database, same underlying services on the backend; this is just the
other way in.

## Design

Styled around what the app actually is — a tutor's notebook — rather than
a generic SaaS dashboard:

- **Layout:** left rail is a student roster (the index), right pane is the
  selected student's "page," tabbed into Sessions / Homework / Progress
  reports.
- **Color:** cool paper background, warm near-black ink, a muted red-pen
  accent used only for things that need attention (overdue homework), a
  moss green for saved/confirmed states.
- **Type:** Source Serif 4 for headings, Inter for body/UI — two distinct
  families, textbook feel without being twee.
- **The one non-decorative detail:** a small dog-eared corner mark on a
  roster row only appears when that student has real overdue homework
  (backed by an `overdue_homework_count` the API computes with a single
  grouped SQL query) — not a static badge.

## What you can do

- Browse the roster and open any student at its own URL (`/students/3`), so a
  page can be bookmarked, shared, or reloaded.
- **Add a student** from the roster's "+ Add" button.
- Log, **edit** and **delete** session notes.
- Assign, **edit**, check off and delete homework.
- Draft a progress report with an LLM, edit it, and save exactly what you reviewed.

Failed saves show a dismissible message above the tabs instead of failing silently.

## Setup

Requires the [tutorflow-mcp](https://github.com/Nishitadoval/tutorflow-mcp) REST API running first
(`npm run dev:api` there, on port 3001 by default).

```bash
npm install
npm start   # http://localhost:4200
```

To point at a deployed backend instead of localhost, change `API_BASE_URL`
in `src/app/core/api-config.ts`.

## Free-tier cold starts

The backend runs on a free tier that sleeps when idle, so the first request
after a quiet spell can take up to a minute, or fail with a gateway error
while the service boots. Rather than showing "could not load" to someone who
just clicked the demo link, the app handles it:

- `core/http/cold-start.ts` retries GET requests that fail with no response,
  502, 503 or 504 (every 4s, up to about a minute). Anything else, such as a
  404 or a real 500, fails immediately, since retrying those would only hide
  bugs.
- Only GETs are retried. Re-sending a POST/PATCH/DELETE after an ambiguous
  failure could repeat a write, and by the time someone is writing, the
  page's first GETs have already woken the server.
- A request pending longer than about 2.5s flips `ServerStatusService.waking`,
  which shows a "Waking the server up" banner so the wait is explained.
- If it still can't connect, the roster and student pane show a short
  message with a "Try again" button.

Optional: a free uptime monitor pinging the backend's `/health` every few
minutes keeps it awake, at the cost of using up the free tier's allowance;
check your host's current limits first.

## Architecture

```
src/app/
  core/
    api-config.ts               - backend base URL, one place to change it
    models/tutorflow.models.ts  - types matching the REST API's JSON shapes
    services/tutorflow-api.service.ts - the only file that knows endpoint URLs
    services/server-status.service.ts - "is the server waking up?" signal
    services/roster-refresh.service.ts - lets the workspace tell the roster to reload
    http/cold-start.ts + cold-start.interceptor.ts - GET retry for cold starts
    http/api-error.ts   - turns a failed request into a sentence for the UI
  routes.ts             - '/' (home) and '/students/:id' (workspace)
  features/
    home/               - the "pick a student" landing view
    roster/             - left rail: searchable student list (router links), overdue
                          indicator, add-student form
    workspace/          - routed container: reads :id, fetches StudentDetail, owns tabs
    sessions/            - session log: form + list, inline edit and delete
    homework/            - homework tracker: form + checklist, inline edit and delete
    progress-reports/    - draft/save flow for the LLM-generated reports
```

`workspace.ts` is the one "smart" container - it reads the student id from the
URL, fetches the combined student detail (sessions + homework + reports in one
call, matching the REST API's `GET /api/students/:id` shape) and refetches
after any write. Refetches after a write are silent (the page stays put rather
than flashing "Loading…" and closing an open form), and switching students
cancels any request still in flight, so a slow response for the previous
student can't overwrite the current one.
The tab components below it are mostly presentational, taking data as
inputs and emitting events upward - except `progress-report-viewer.ts`,
which talks to the API directly for its own draft/save flow since that
flow doesn't affect the rest of the student's data.

## Deploying to Vercel

1. Push this folder to its own GitHub repo (or a subfolder of a monorepo —
   just point Vercel's "Root Directory" setting at it if so).
2. In Vercel, "Add New Project" → import that repo. `vercel.json` in this
   folder already sets the build command and output directory
   (`dist/tutorflow-dashboard/browser`) — Vercel should pick it up
   automatically.
3. Before your first deploy, open `src/app/core/api-config.ts` and confirm
   `DEPLOYED_API_BASE_URL` matches your actual deployed Render URL.
4. Deploy. `API_BASE_URL` switches automatically based on hostname (see
   that file's comment), so the same build works both locally and deployed
   with no separate environment-file setup.
5. **Important last step:** once you have your Vercel URL, go back to your
   Render deployment (tutorflow-mcp) and set the `DASHBOARD_ORIGIN`
   environment variable to that exact URL, then redeploy. Without this,
   the backend accepts requests from any origin — see the access-control
   note in `src/api/server.ts` for why that matters once this is public.

## A correctness detail worth knowing

Saving a progress report sends the *exact* drafted text back to the
server (`saveProgressReport(studentId, summary)`) rather than asking the
server to save "whatever the LLM generates now." An LLM call isn't
deterministic - if the save button triggered a fresh generation instead of
persisting the reviewed draft, what you approved on screen and what
actually got stored could quietly differ. The API's
`POST /students/:id/progress-report` endpoint only ever saves the text
it's given; drafting and saving are two separate calls
(`/progress-report/draft` and `/progress-report`) for exactly this reason.

## Tests

```bash
npm test
```

Plain Vitest in a Node environment, covering the logic that's easy to get
subtly wrong and doesn't need a DOM: the cold-start retry (which statuses are
retried, that other errors fail immediately, the retry budget, that one
"waking up" token spans all retries and is released on cancel), the
server-status signal, and the error-message mapping.

Component rendering isn't unit-tested. The flows were exercised in a real
browser while building (routing, deep links, add/edit/delete, error states),
but that was a manual run with a throwaway script, not part of the suite. If
this grows, Playwright component or end-to-end tests are the next step.

GitHub Actions (`.github/workflows/ci.yml`) runs the tests and a production
build on every push and pull request.
