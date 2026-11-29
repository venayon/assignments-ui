# Assignments App Help

## Run the application

From the project root:

```bash
docker compose up --build -d
docker compose ps
```

Open the dashboard at <http://localhost:5173>. The backend is on port 3001, MongoDB on 27017, and the frontend on 5173.
The Docker images use Node.js 24 and MongoDB 7. The frontend uses React/TypeScript, native fetch and one plain CSS file.

```bash
docker compose logs -f frontend backend mongodb
curl http://localhost:3001/api/health
```

Stop while retaining data with `docker compose down`. Do not remove the MongoDB volume when upgrading; it holds
allocations, candidate attempts, migration backups and question data.

## Pages

| Route | Purpose |
| --- | --- |
| / | Dashboard; total submissions counts completed whole attempts. |
| /questions | Question bank, category filter, activation and deletion. |
| /questions/new | Create a question. IDs are generated automatically; categories are Java, Python, TypeScript, React and General. |
| /assignments | Create assignment templates, choose a level and select active questions. |
| /allocations | Allocate an assignment to an email with an expiry date and saved send-mail preference. |
| /candidate-results | Admin view of all whole candidate attempts; filter by assignment name. |
| /candidate-results/:attemptId | Read-only admin review using the shared question-and-answer review component. |
| /assignments/:id/run | Candidate quiz; no management navigation. |

The original six-page development roadmap is complete. The allocation/reporting follow-up changes are documented in
AGENTS.md. No extra runtime libraries have been added.

## Allocate an assignment

On **Allocate assignment**, fill these four fields:

1. **Assignment:** choose an assignment template from the dropdown.
2. **Email:** enter the candidate's email; the server trims and lowercases it.
3. **Expires:** choose a calendar date. The label and selected-date preview use dd-mm-yyyy. The API accepts an ISO date,
   such as 2099-12-31, and MongoDB stores its calendar date at UTC midnight. The allocation is valid through the end of
   that selected day in Europe/London. Past dates and invalid dates are rejected.
4. **Send mail:** select exactly one of the Yes/No checkboxes. The server saves a boolean.

**No email service is configured and no email is sent.** The Yes/No value is only a saved preference. After saving,
copy the candidate-specific link from the saved allocation and email it manually. The link includes the allocation ID:

```text
http://localhost:5173/assignments/ASN-001/run?allocation=<allocationId>
```

The allocation stores allocationId, assignmentId, email, expires, sendmail and server-generated createddate.
The candidate sees the saved email; the server derives their identity from the allocation instead of trusting a typed
candidate ID. It also checks that the allocation belongs to the assignment and has not expired. Generic quiz starts
remain supported for templates with no allocations. Once a template has allocations, a candidate-specific link is
required, so removing its allocation parameter does not bypass expiry checks for a new start. Completed result links
remain readable after expiry; unfinished allocated attempts cannot continue after expiry.

Localhost links work only on the same computer. Remote candidates need a reachable app host. Candidate layout isolation
is not authentication: management routes/APIs currently have no login or role enforcement.

## IDs and attempt counts

- **assignmentId** identifies a reusable quiz template. It is intentionally the same for all candidates allocated that quiz.
- **allocationId** identifies a particular invitation. Separate allocations can share the same email and template.
- **attemptId** is a unique UUID for one candidate session. It is the primary identity of a candidate_results document.
- **attempt** is an atomic sequence number for normalized email + assignmentId (legacy non-email IDs use normalized
  candidate identity). Multiple allocations to the same email/template do not reset the sequence. Simultaneous starts
  use a MongoDB $inc counter, not countDocuments()+1.
- **attemptCount** in the admin table is the actual number of stored attempts for that email/template. Deleted attempts
  are not included in this count, but their sequence numbers are not reused.

## One whole candidate_results document per attempt

A complete assignment snapshot is stored in candidate_results when the candidate starts, not only after submission.
It includes assignment ID/name/level, candidate ID/email, allocation ID when present, unique attempt ID, attempt number,
80% pass mark, timestamps, status and the full questions array.

Every question stores its original ID, category, text, four choice texts and answer key. Each successful answer save
updates answer_selected in that same array. Submitted questions also hold result (Correct/Wrong). The final document
stores scorePercent, correctAnswers, passed and submittedAt. Editing or deleting source questions does not alter a saved
attempt's question text, choices or original answer key.

Statuses:

| Status | Meaning |
| --- | --- |
| in_progress | The candidate has started; the whole snapshot and acknowledged answer selections are stored. |
| closed | The candidate used Save and close, or a best-effort browser close notification arrived. The attempt is incomplete and resumable before expiry. |
| submitted | Final, read-only result. Repeated submissions return the original grade without creating another row. |

Every answer selection is autosaved; controls remain disabled until the save succeeds or fails. A failed save restores
the previous selection and displays an error so it can be retried. Reloading the attempt restores saved selections.

**Save and close** explicitly persists the closed state. Pagehide/unmount also sends a small sendBeacon notification.
Browser crashes, network loss or operating-system termination can prevent a close event; answer persistence does not
depend on it. The whole record and every acknowledged answer already exist even if status remains in_progress.
A selection whose save never reached the server cannot be guaranteed.

After submission, the candidate sees every question and all choices, their selection, the correct answer and
Correct/Wrong. Exactly 80% passes. The pass decision uses the exact score fraction; the displayed percentage has up to
two decimals. Candidate endpoints withhold answer keys before submission. Results URLs include ?attempt=... and can be
saved and reloaded.

## Admin results and composite review

**Candidate assignments** displays assignmentId, assignmentName, candidateid, level, passPercent, passed, attempt,
attemptCount, status and submittedAt. The assignment-name dropdown uses saved names, so deleted templates can still be
reviewed. Closed/unfinished rows show Not submitted instead of a final pass/fail.

Click a row or candidate link to review its entire saved assignment. Submitted links contain candidateid + submittedAt
as composite lookup keys and the unique attemptId to disambiguate simultaneous timestamps. The API verifies the supplied
composite fields. Unsubmitted rows have no submittedAt and are resolved by their unique attempt ID and candidate ID.

Admin and candidate result screens use the same QuizReview component. Admins can also inspect partial/closed attempts;
unanswered questions are marked Not answered. Admin review exposes the saved answer keys, while candidate quiz endpoints
hide them until submission.

## Existing data migration

The backend runs an idempotent migration before listening:

1. Exact old per-question rows are backed up in candidate_results_legacy.
2. Existing quiz_attempts snapshots are copied into whole candidate_results documents. Legacy-only rows are grouped by
   their original attempt ID, with older identity/timestamp grouping where necessary.
3. Old answer rows are removed only after backup and whole-record insertion.
4. The old compound question-row index is replaced by a unique attemptId index; counters are initialized.
5. app_migrations records completion so restarts do not re-import deleted historical records.

The original quiz_attempts collection and the backup collection are retained. Missing legacy question text or answer
keys cannot be reconstructed; imported records explicitly mark unavailable information rather than inventing it.
The migration does not reset Docker volumes or reseed user data.

On this workspace's upgrade, 11 answer rows were backed up and 5 existing snapshots became 5 whole candidate records.

## API documentation

Swagger UI: <http://localhost:3001/api/docs>

OpenAPI JSON: <http://localhost:3001/api/openapi.json>

| Method | Route | Purpose |
| --- | --- | --- |
| GET/POST | /api/questions | List/create questions; omitted IDs are generated. |
| GET/PATCH/DELETE | /api/questions/:questionId | Read/update/delete a question. Assigned questions cannot be deleted. |
| GET/POST | /api/assignments | List/create templates from active questions. |
| GET/PATCH/DELETE | /api/assignments/:assignmentId | Read/update/delete a template. |
| GET/POST | /api/allocations | List/save allocations for manual sharing. |
| GET | /api/allocations/:allocationId/quiz | Validate allocation/expiry and get candidate quiz metadata. |
| DELETE | /api/allocations/:allocationId | Maintenance/test allocation cleanup. |
| GET | /api/assignments/:assignmentId/quiz | Metadata for old generic quiz links. |
| POST | /api/attempts | Start with assignmentId plus allocationId or legacy candidateid. |
| GET | /api/attempts/:attemptId | Redacted candidate attempt, or completed review. |
| PATCH | /api/attempts/:attemptId/answer | Autosave {question_id, answer_selected}; submitted records reject edits. |
| POST | /api/attempts/:attemptId/close | Mark an unfinished whole attempt closed. |
| DELETE | /api/attempts/:attemptId | Delete one whole attempt for maintenance/tests. |
| GET | /api/results | Admin whole-attempt rows; filters: assignmentId, email, candidateid, attemptId. |
| GET | /api/results/:attemptId?candidateid=...&submittedAt=... | Admin full review; supplied composite values must match. |
| POST | /api/results | Finalize {attemptId, answers}; legacy candidateid/assignmentId payload is supported. |
| DELETE | /api/results/:resultId | Delete one whole result by its MongoDB _id. |

The legacy POST results payload now returns one saved whole attempt, with a results question array for compatibility.
GET results always returns whole documents, including unfinished attempts; clients must no longer expect one row per answer.

## Playwright verification

From the project root:

```bash
docker compose up --build -d
cd tests
npm ci
npx playwright install chromium
npm test
```

Only allocation/results tests:

```bash
npm test -- allocations.api.spec.ts allocations.gui.spec.ts
```

Run visibly in installed Google Chrome, one test at a time:

```bash
npm run test:chrome -- allocations.gui.spec.ts quiz.gui.spec.ts
```

The Chrome configuration uses the installed Chrome channel, headless: false, one worker and the existing 1000 ms action
delay. It does not use ChromeDriver. Candidate/allocation flows allow 60 seconds per test for this slowdown.

Pause and step through a test using Playwright Inspector, or open the interactive runner/report:

```bash
npm run test:chrome:debug -- allocations.gui.spec.ts
npm run test:chrome:ui
npm run test:report
```

The regular suite uses two workers for stable local browser execution. The HTML report is in tests/playwright-report.
Screenshots, traces and videos are in tests/test-results. Failed GUI tests
retain a screenshot, video and trace. Successful layout checks attach desktop/mobile screenshots for all admin pages,
candidate results and the shared closed-attempt review. Runs replace the preceding report/artifacts.

Tests create and clean up their own data. They cover concurrent normalized-email attempt counts, allocation validation,
manual sharing, autosave, close/reload, one-row storage, immutable grading, admin filtering/composite review and the
original question/assignment flows. They do not alter seeded/user records or send emails.

## Learning notes

- **Interfaces and unions:** QuizAttempt describes the whole saved record; status is a string union, similar to a Java
  enum or Python Literal. An Allocation interface describes the separate invitation.
- **Shared rendering:** QuizReview receives a typed attempt through props, like passing a DTO into a Java/Python
  rendering function. Candidate and admin views display the same review logic.
- **Atomic updates:** MongoDB $inc allocates attempt numbers and a conditional update finalizes one record once.
  This is similar to a database sequence and a compare-and-set operation; it prevents count/read/write races.

For frontend live reload, stop the frontend container and run Vite locally with Node.js 22.12+ (24 recommended):

```bash
docker compose stop frontend
cd frontend
npm ci
npm run dev
```

The backend and MongoDB must remain running. The frontend proxy sends /api requests to Express, avoiding CORS setup.
