# Assignments App Help

## Current status

This project is being built in six iterations. Iterations 1, 2, 3, 4 and 5 are implemented:

- A Node.js and TypeScript backend using Express, Mongoose, and Zod.
- MongoDB 7, connected through Mongoose, with seeded sample questions and an assignment.
- Docker Compose configuration for the backend and database.
- A `GET /api/health` endpoint.
- CRUD endpoints for questions and assignments.
- Result submission and grading endpoints. Each answer is stored in `candidate_results`.
- Interactive Swagger UI at `/api/docs`, backed by an OpenAPI 3.0 specification.
- Playwright API tests for health, CRUD, validation, and result grading.
- A React and TypeScript frontend built with Vite and React Router.
- A dashboard at `/` showing question, active question, assignment and submission counts.
- A question bank at `/questions` with category filtering, status toggles and deletion.
- Playwright Chromium tests for dashboard counts, navigation, filtering, persisted status changes, deletion and errors.

Open the frontend at <http://localhost:5173>. Create questions at <http://localhost:5173/questions/new> and manage
assignments at <http://localhost:5173/assignments>. Iteration 5 has been extended with the requested candidate quiz,
80% pass mark, read-only result review and saved attempt snapshots. Start Quiz links now open the candidate flow.

Iteration 4 adds a controlled question form with required-field validation, whitespace trimming, correct-answer radio
buttons, a saving state, API error messages and a creation confirmation. Question IDs are generated automatically on the
server. Category is a single-select dropdown containing Java, Python, TypeScript, React and General. Tests cover
validation, automatic IDs, category selection, creation and database persistence, and retrying after server errors.

Iteration 5 adds the assignment list and a controlled creation form. Enter a unique assignment ID and name, select a
level, and choose one or more active questions. Inactive questions are omitted from the checkboxes. The backend also
checks that every selected question is still active when the assignment is saved.

The dashboard counts each stored answer in `candidate_results` as one submission. A completed quiz with three answers
therefore adds three submissions. `quiz_attempts` separately groups each candidate's attempt and retains the presented
question snapshots and final score.

## Technologies

| Technology               | Use                                                                                   |
|--------------------------|---------------------------------------------------------------------------------------|
| Node.js                  | Runs the backend JavaScript.                                                          |
| TypeScript               | Adds static types to the backend code.                                                |
| React + React Router     | Renders the frontend and navigates between its pages.                                 |
| Vite                     | Builds the frontend and proxies `/api` requests to Express.                           |
| Express 5                | Handles HTTP routes, including `/api/health`.                                         |
| Mongoose                 | Connects the backend to MongoDB.                                                      |
| Zod                      | Validates API request bodies and returns structured validation errors.                |
| OpenAPI 3.0 + Swagger UI | Documents the API and provides an interactive browser interface for trying endpoints. |
| MongoDB 7                | Stores application data in the `assignments` database.                                |
| Docker Compose           | Starts MongoDB and the backend together.                                              |
| Playwright               | Runs the API health, CRUD, and grading tests.                                         |

## Design decisions

- **Keep the first iteration small:** it establishes the database, backend, and health check before adding API features
  or a UI.
- **Run the backend and database in containers:** Compose connects the backend to MongoDB using the service name
  `mongodb`. The backend is available on port `3001`; MongoDB is published on port `27017`.
- **Connect to MongoDB before listening:** the backend exits with an error if it cannot establish its database
  connection, rather than reporting a healthy service that cannot use its database.
- **Expose database connection status in the health response:** `/api/health` returns `status: "ok"` and the Mongoose
  connection state.
- **Seed initial sample data with Mongo's init directory:** `mongo-init.js` populates sample questions and an assignment
  when MongoDB initializes a new data directory. MongoDB only runs these initialization scripts when the data directory
  is empty.
- **Validate request bodies with Zod:** invalid input returns HTTP 400 with a list of validation issues; duplicate IDs
  return HTTP 409.
- **Use the documented collection names and IDs:** questions use `question_id`, assignments use `assignmentId`, and
  results are stored as one graded document per answer in `candidate_results`.
- **Protect assignment references:** assignments can only contain existing active questions, and a question used by an
  assignment cannot be deleted.
- **Require complete quiz submissions:** a result submission must provide exactly one answer for every question in its
  assignment. The response includes correct-answer count, score percentage and an 80% pass/fail decision.
- **Use Playwright for API-level checks:** tests verify behavior over HTTP and do not require a browser UI.
- **Publish an OpenAPI document and Swagger UI:** the API contract is available at `/api/openapi.json`, and `/api/docs`
  renders it with interactive request controls.
- **Keep frontend state local:** each page uses React `useState` and `useEffect`, with native `fetch()` calls in
  `frontend/src/api.ts`. There are no state-management, form or component libraries.
- **Use one browser origin:** the browser calls `/api` on port `5173`. Vite forwards these requests to
  `http://backend:3001` in Docker, or `http://127.0.0.1:3001` during local development, so no CORS middleware is needed.
- **Keep the frontend container simple for local learning:** it builds the frontend and serves the output with Vite
  preview. This setup is intended for local development and verification.

## Start the app

From the project root:

```bash
docker compose up --build -d
```

The first startup may take a little longer while Docker downloads the images and builds the backend and frontend.
Open <http://localhost:5173> once the services are ready.

To follow service logs:

```bash
docker compose logs -f frontend backend mongodb
```

Stop the containers, keeping the MongoDB data volume:

```bash
docker compose down
```

To stop containers and remove the stored MongoDB data volume (this deletes the local database contents):

```bash
docker compose down --volumes
```

## Check the services and database

Show service state:

```bash
docker compose ps
```

Check the health endpoint from a terminal:

```bash
curl http://localhost:3001/api/health
```

When both services are ready, the response should be:

```json
{
  "status": "ok",
  "mongodb": "connected"
}
```

Check MongoDB directly and count the seeded records:

```bash
docker compose exec mongodb mongosh assignments --quiet --eval \
  'printjson({questions: db.questions.countDocuments(), assignments: db.assignment.countDocuments(), results: db.candidate_results.countDocuments()})'
```

On a new database volume, the seed data includes three questions, one assignment, and no candidate results. If the
collections are empty, check the MongoDB startup logs and whether the data volume was already initialized:

```bash
docker compose logs mongodb
```

## Run the tests

From the project root, install the Playwright test dependencies and Chromium once, then run all tests:

```bash
cd tests
npm ci
npx playwright install chromium
npm test
```

The tests expect all three Compose services to be running. The API and GUI projects use ports `3001` and `5173`
respectively. The GUI tests create their own questions and assignments through the frontend proxy and clean them up
afterwards; they do not change the seeded questions.

From the `tests` directory, run only the GUI tests, only the API tests, or watch the GUI tests in a browser:

```bash
npm test -- --project=gui
npm test -- --project=api
npm test -- --project=gui --headed
```

The health test checks that `GET /api/health` succeeds and returns `status: "ok"` with `mongodb: "connected"`.

The API tests also cover:

- Question create, read, update, filter, and delete.
- Assignment create, read, update, and delete, including preventing deletion of an assigned question.
- Input validation and complete answer submissions with persisted grading results.

## Watch GUI tests in Google Chrome (like Selenium)

Use this workflow to watch the browser execute each test, inspect the page or step through actions. This uses your
installed Google Chrome; no ChromeDriver or Selenium server is needed. The default `npm test` still uses headless
Chromium for GUI tests and runs the API tests too.

### 1. Start the application

From the project root:

```bash
docker compose up --build -d
docker compose ps
```

Check <http://localhost:5173> loads before running the tests. Run Playwright on your Mac so its Chrome windows appear on
your desktop; the app stays in Docker.

### 2. Install test dependencies

```bash
cd tests
npm ci
npx playwright install chromium
```

The Chrome commands below use Google Chrome installed on your computer. If it is missing, install it
from <https://www.google.com/chrome/> first. The Chromium installation above supports the regular headless tests and
installs Playwright's video recording dependency.

### 3. Watch the full GUI suite in Chrome

```bash
npm run test:chrome
```

This opens visible Chrome windows and runs one test at a time. Browser actions have a 1000 ms delay so you can follow
navigation, filtering, status changes and deletion. The test browser uses a separate temporary profile, so it does not
use your personal Chrome tabs or login session. Windows close when their test finishes.

To watch just the status toggle test:

```bash
npm run test:chrome -- --grep "toggles active status"
```

### 4. Pause and step through a test

```bash
npm run test:chrome:debug -- --grep "toggles active status"
```

Chrome and Playwright Inspector open with execution paused. Use **Step over** to advance through actions, **Resume** to
continue, and **Pick locator** to inspect page elements. This is similar to stepping through a Selenium test in a Java
or Python debugger. Inspector debug mode removes the normal test timeout while you inspect.

### 5. Open the interactive test runner

```bash
npm run test:chrome:ui
```

Select a test and click its Run button. UI mode lets you rerun tests, inspect action snapshots and examine locators,
console output and network requests. Stop it with `Ctrl+C` in the terminal when finished.

### 6. Review screenshots and failures

Run only the layout inspection test, then open the HTML report:

```bash
npm run test:chrome -- --grep "captures desktop and mobile layouts"
npm run test:report
```

The test saves eight screenshots: dashboard, question bank, create question and assignments at desktop (`1280 × 900`)
and mobile (`390 × 844`) sizes. In the report, open the test and expand its attachments to review them. It also checks
that these
pages do not overflow horizontally; the question table scrolls inside its own region on mobile. These screenshots
support human layout review; there are no screenshot-baseline comparisons yet.

The HTML report is stored in `tests/playwright-report/`; screenshot files and failure artifacts are stored in
`tests/test-results/`. Failed GUI tests retain a screenshot, video and trace for investigation. Each run replaces the
preceding report and results.

### Configuration and Selenium equivalents

`tests/playwright.chrome.config.ts` extends the normal configuration with a visible Chrome project. `channel: "chrome"`
selects Google Chrome, `headless: false` displays it, `workers: 1` runs tests one at a time and `slowMo: 1000` slows
browser actions. You can edit the delay in this file.

| Selenium concept                 | Playwright equivalent                                                 |
|----------------------------------|-----------------------------------------------------------------------|
| ChromeDriver browser session     | Built-in `page` fixture with the Chrome channel                       |
| `driver.get(url)`                | `await page.goto(url)`                                                |
| Locate and click a button        | `await page.getByRole("button", { name: "..." }).click()`             |
| Wait until an element is visible | `await expect(locator).toBeVisible()`; locator actions also auto-wait |
| Setup/teardown hooks             | `test.beforeEach` and `test.afterEach`                                |

Playwright
references: [Chrome browser channels](https://playwright.dev/docs/browsers), [running and debugging tests](https://playwright.dev/docs/running-tests),
and [UI mode](https://playwright.dev/docs/test-ui-mode).

## API routes

| Method   | Route                            | Purpose                                                              |
|----------|----------------------------------|----------------------------------------------------------------------|
| `GET`    | `/api/health`                    | Report backend and MongoDB status.                                   |
| `GET`    | `/api/questions`                 | List questions; optional `category` and `active=true/false` filters. |
| `POST`   | `/api/questions`                 | Create a question.                                                   |
| `GET`    | `/api/questions/:questionId`     | Read a question by its `question_id`.                                |
| `PATCH`  | `/api/questions/:questionId`     | Update one or more question fields.                                  |
| `DELETE` | `/api/questions/:questionId`     | Delete a question not referenced by an assignment.                   |
| `GET`    | `/api/assignments`               | List assignments.                                                    |
| `POST`   | `/api/assignments`               | Create an assignment using active question IDs.                      |
| `GET`    | `/api/assignments/:assignmentId` | Read an assignment.                                                  |
| `PATCH`  | `/api/assignments/:assignmentId` | Update assignment fields.                                            |
| `DELETE` | `/api/assignments/:assignmentId` | Delete an assignment.                                                |
| `POST`   | `/api/results`                   | Grade and store a complete assignment submission.                    |
| `GET`    | `/api/results`                   | List results; optional `candidateid` and `assignmentId` filters.     |
| `DELETE` | `/api/results/:resultId`         | Delete a stored result record by MongoDB ID.                         |

## Swagger API documentation

With the containers running, open the interactive API documentation at:

<http://localhost:3001/api/docs>

The raw OpenAPI document is available at:

<http://localhost:3001/api/openapi.json>

In Swagger UI, expand an endpoint, choose **Try it out**, enter any required parameters or request body, then choose
**Execute**. Requests are sent to the local backend.

Example question creation:

```bash
curl -X POST http://localhost:3001/api/questions \
  -H 'Content-Type: application/json' \
  -d '{
    "category": "TypeScript",
    "question": "Which keyword declares a constant?",
    "choice": {"a":"const","b":"let","c":"var","d":"static"},
    "answer": "a"
  }'
```

Example result submission:

```bash
curl -X POST http://localhost:3001/api/results \
  -H 'Content-Type: application/json' \
  -d '{
    "candidateid": "CAND-101",
    "assignmentId": "ASN-001",
    "answers": [
      {"question_id":"Q-001","answer_selected":"b"},
      {"question_id":"Q-002","answer_selected":"c"}
    ]
  }'
```

To compile the backend TypeScript:

```bash
(cd backend && npm install && npm run build)
```

## View in a browser

The dashboard and question bank are available at:

<http://localhost:5173>

<http://localhost:5173/questions>

<http://localhost:5173/questions/new>

The interactive API documentation is available at:

<http://localhost:3001/api/docs>

The backend health JSON is still available at:

<http://localhost:3001/api/health>

## Frontend development and key concepts (iteration 3)

For frontend live reload, use Node.js 22.12 or newer (Node.js 24 is used in Docker). Start the backend and database with
Compose, then run Vite locally. Stop the frontend container first so port `5173` is available:

```bash
docker compose up -d mongodb backend
docker compose stop frontend
cd frontend
npm ci
npm run dev
```

To check the frontend TypeScript and create a build, run `npm run build` from `frontend`.

- **Interfaces and union types:** `src/types.ts` defines the API data shapes, similar to Java DTOs or Python typed
  models. `Answer` restricts values to `"a" | "b" | "c" | "d"`. These TypeScript types are compile-time checks; Zod
  still validates incoming data at the backend. JSON dates arrive as strings.
- **State and controlled inputs:** `useState` stores values that affect rendering. Calling its setter updates the
  component. The category dropdown gets its `value` from state and updates it in `onChange`; unlike assigning a Java
  field, the setter schedules the interface update. Array `map` and `filter` create new arrays when a question changes
  or is deleted.
- **Effects and cleanup:** `useEffect` loads API data when a page mounts. Its cleanup aborts outstanding requests when
  the page unmounts. An `AbortController` also makes this safe when React Strict Mode checks effects by running setup
  and cleanup again during development.

Frontend files stay flat in `frontend/src`: `main.tsx` starts React, `App.tsx` defines routes, `Navbar.tsx` provides
navigation, `Dashboard.tsx` and `QuestionBank.tsx` implement the two pages, `api.ts` handles HTTP requests, `types.ts`
describes API data and `index.css` contains all styling.

## Create question (iteration 4)

Open `/questions/new` from the navigation bar or the question bank's **Create question** link. Select exactly one
category from **Java, Python, TypeScript, React and General**, enter the question text and four choices, then select the
correct answer and submit. The placeholder **Select a category** is not a valid category. All text fields reject empty
or whitespace-only values. Leading and trailing whitespace is removed before sending the request. React displays a
validation summary and moves keyboard focus to it when input is invalid.

The page calls `POST /api/questions` without a question ID. The backend assigns a unique ID using Node.js's built-in
`randomUUID()`, prefixed with `Q-`, and supplies `active: true` and the creation date. There is no question ID input. On
success, the form clears, resets Category to its placeholder, and displays the assigned ID with a link to the question
bank. While saving, its fields and submit button are disabled. On API errors, the entered values and selected category
are retained so you can retry. Existing API clients can still supply their own IDs; seeded question IDs are preserved.

Files added or updated: `frontend/src/CreateQuestion.tsx`, `types.ts`, `api.ts`, `App.tsx`, `Navbar.tsx`,
`QuestionBank.tsx`, `index.css`, `tests/create-question.gui.spec.ts` and the existing screenshot test in
`tests/frontend.gui.spec.ts`. No dependencies were added.

Key concepts:

- **Controlled inputs:** React state holds each field's value. Text inputs use `value`/`onChange`; radio buttons use
  `checked`/`onChange`. Updating state keeps the data and visible form in sync.
- **Interface extension and union types:** `QuestionInput` describes the request data without an ID, while
  `Question extends QuestionInput` adds the server-assigned ID, active status and creation date, similar to Java DTO
  inheritance. `Answer | ""` allows the form to represent an unselected radio group before validation.
- **Immutable object updates:** `{ ...current, [option]: value }` creates a new choices object with one changed field.
  It is similar to copying a Python dictionary with an updated entry; replacing the object lets React recognise the
  state change.

From the project root, rebuild the frontend and run the iteration 4 tests:

```bash
docker compose up --build -d
cd tests
npm ci
npx playwright install chromium
npm test -- --project=gui create-question.gui.spec.ts
```

To watch these tests in installed Google Chrome, step through them, or run the complete API and GUI suite (from
`tests`):

```bash
npm run test:chrome -- create-question.gui.spec.ts
npm run test:chrome:debug -- create-question.gui.spec.ts --grep "creates a trimmed active question"
npm test
```

## Manage assignments (iteration 5)

Open <http://localhost:5173/assignments> from the main navigation or the dashboard's **View assignments** link. The
table
shows each assignment's ID, name, level, question count, Start Quiz link and a read-only share-link field. Select and
copy
the share-link field to send only the candidate quiz URL.

To create an assignment, enter a unique assignment ID (for example `ASN-002`) and a name, select **Beginner**,
**Intermediate** or **Advanced**, and check at least one active question. You can select several questions and uncheck
them before saving. Assignment IDs follow the existing API's required field; question IDs remain generated
automatically.
After saving, the new assignment appears in the table, a confirmation is shown and the form clears. Reloading the page
loads the persisted assignment from MongoDB.

The form validates empty or whitespace-only IDs and names, missing levels and empty selections. The fields and submit
button are disabled while saving. Duplicate IDs or questions that have become inactive produce an error while preserving
the form values. If no active questions exist, creation is disabled and a link directs you to the question bank.

Files added or updated: `frontend/src/Assignments.tsx`, `api.ts`, `App.tsx`, `Navbar.tsx`, `Dashboard.tsx`, `index.css`,
`tests/assignments.gui.spec.ts`, the layout checks in `tests/frontend.gui.spec.ts`, and this help file. The existing
backend
assignment endpoints are reused and no dependencies are added.

Key concepts:

- **Controlled checkbox arrays:** `questionIds` is a `string[]`, similar to a Java `List<String>` or Python list. Each
  checkbox uses `checked={questionIds.includes(id)}`. Adding with spread or removing with `filter` produces a new array
  for React to render.
- **String unions:** the level state is `Assignment["level"] | ""`. This permits the three valid level values and an
  empty placeholder; it works like a small Java enum with an explicit unselected state.
- **Async loading and updates:** `useEffect` loads assignments and questions together with `Promise.all`, then filters
  out inactive questions. After a successful POST, updating the assignments state adds the saved record to the table.

From the project root, start the containers and run the iteration 5 GUI tests:

```bash
docker compose up --build -d
cd tests
npm ci
npx playwright install chromium
npm test -- --project=gui assignments.gui.spec.ts
```

From `tests`, run all API and GUI tests, watch iteration 5 in Google Chrome, or open the report:

```bash
npm test
npm run test:chrome -- assignments.gui.spec.ts
npm run test:report
```

The creation test attaches desktop and mobile screenshots with selected questions, in addition to the general page
screenshots. The tests create and clean up their own questions and assignments; they do not change the seeded records.

## Candidate quiz and saved results (iteration 5 extension)

Share the assignment's **Start Quiz** URL, for example `http://localhost:5173/assignments/ASN-001/run`. The candidate
page has no management navigation or links to the question bank. Enter a candidate ID and start the quiz. Questions
appear one at a time; Previous and Next preserve selections while the page remains open. Every question must be answered
before submission. Reloading an unfinished attempt keeps its identity and question snapshot but clears unsent
selections.

The backend grades the saved answer key with an **80% pass mark**. Exactly four correct answers out of five pass; three
out of five fail. The pass decision uses the exact fraction rather than the displayed percentage rounded to two
decimals.
The result shows the score, pass/fail, candidate ID and a read-only review of every question, all four choices, the
selected answer, the correct answer and Correct/Wrong. There are no answer-edit or resubmit controls after completion.

Each attempt receives a unique ID. Its URL contains `?attempt=...`; save that URL to return to the same result after a
reload. Repeated candidate attempts are separate. Retrying a submitted attempt returns the original result, even if a
different answer payload is sent. A single MongoDB document update locks the result; per-question records are written
with idempotent upserts so retrying does not create duplicates and can repair an interrupted per-question write.

### What is saved

- **`quiz_attempts`:** one document per attempt, with candidate ID, assignment ID/name/level, start and submission
  times,
  pass percentage, score and pass/fail. All presented questions, categories, four choice texts and answer keys are
  copied when the candidate starts. Selected answers and correctness are added on submission. Subsequent edits or
  deletion of the source question/assignment do not rewrite the saved attempt.
- **`candidate_results`:** one record per submitted question, containing the attempt ID, candidate/assignment details,
  question text/category, all four choices, selected answer, saved correct answer, correctness, timestamp, score,
  pass percentage and pass/fail. Older records are left unchanged; their missing historical snapshots cannot be
  restored.

These saved values support later reference or re-evaluation without relying on the current question bank. The result
page displays the original grading decision; no regrading interface has been added.

### Candidate APIs

| Method | Route                                 | Purpose                                                                                                            |
|--------|---------------------------------------|--------------------------------------------------------------------------------------------------------------------|
| GET    | `/api/assignments/:assignmentId/quiz` | Candidate quiz name, level, question count and pass mark.                                                          |
| POST   | `/api/attempts`                       | Start with `{candidateid, assignmentId}`; save snapshots and return questions without the answer key.              |
| GET    | `/api/attempts/:attemptId`            | Resume an unfinished attempt or read its completed result. Correct answers are withheld until submission.          |
| POST   | `/api/results`                        | Submit `{attemptId, answers: [{question_id, answer_selected}]}`; the server grades its stored snapshot.            |
| GET    | `/api/results?attemptId=...`          | Retrieve the per-question saved records for one attempt.                                                           |
| DELETE | `/api/attempts/:attemptId`            | Maintenance/test cleanup of an attempt and its per-question results. No deletion controls are shown to candidates. |

The legacy result-submission body with `candidateid` and `assignmentId` remains supported and now stores question
snapshots
at submission time, plus the 80% pass decision. Candidate links use the new snapshot-at-start flow.

Candidate layout isolation is not authentication: management APIs and routes still have no access controls. `localhost`
links work only on the same machine; remote candidates need a reachable deployment/host. No links have been sent to
anyone.

Files added/updated include `frontend/src/TakeQuiz.tsx`, `App.tsx`, `Assignments.tsx`, `types.ts`, `api.ts`,
`index.css`,
`backend/src/models.ts`, `routes.ts`, `validation.ts`, `openapi.ts`, `tests/quiz.api.spec.ts`, `tests/quiz.gui.spec.ts`
and
the existing assignment navigation test. No dependencies are added.

Key concepts:

- **State dictionaries:** `Record<string, Answer>` maps question IDs to selected answer keys, like a Java `Map<String,
  Answer>` or a Python dictionary. React re-renders when a copied dictionary is set.
- **Snapshots:** copying the presented question and answer data into an attempt is like storing a Java DTO or Python
  dictionary copy for an audit record; future source edits do not change it.
- **Idempotent submission:** an atomic MongoDB update finalizes an unfinished attempt once. Repeating the request reads
  that final result; per-question upserts insert only missing records and never overwrite the saved answer.

From the project root:

```bash
docker compose up --build -d
cd tests
npm ci
npx playwright install chromium
npm test
```

From `tests`, run only the candidate API/GUI checks, watch the candidate flow in installed Chrome, or view screenshots:

```bash
npm test -- quiz.api.spec.ts quiz.gui.spec.ts
npm run test:chrome -- quiz.gui.spec.ts
npm run test:report
```

The multi-step candidate GUI tests allow 60 seconds per test to support the configured visible-browser slowdown. The
passing flow captures desktop and mobile result screenshots, verifies DB records, edits a source question and reloads
the result to confirm that its saved review is unchanged. API tests cover 80%/60%, incomplete/duplicate/foreign answers,
client-supplied grading fields, source deletion, repeated/concurrent submissions and repairing missing answer records.
