# Project Instructions (`AGENTS.md`)

## Developer Persona & Teaching Style

- The developer has a strong **Java and Python** background and is using this project to learn **TypeScript, React,
  Node.js/Express, MongoDB, Docker, and Playwright**.
- Briefly relate new TypeScript/React concepts to Java or Python equivalents (e.g., `interface` vs Java interface, `zod`
  vs Pydantic, `useState` vs component state).

## STRICT GUARDRAIL: Keep It Simple (No Over-Engineering)

- **Zero extra libraries:** Use native browser `fetch()` (no Axios). Use React `useState` and `useEffect` (no Redux,
  Zustand, React Query, or React Hook Form).
- **Simple styling:** Use clean, semantic HTML (`<label>`, `<fieldset>`, `<button>`, `<table>`) with one plain
  `index.css` file (GOV.UK-inspired clean layout) so Playwright role/label locators work cleanly.
- **Flat folder structure:** Keep files flat and obvious (`/backend/src`, `/frontend/src`, `/tests`). Do not create
  abstract base classes, dependency injection containers, repositories, or deep nested directories.
- **Readable TypeScript:** Use clear `interface` and `type` definitions. Never use `any`, and avoid complex generic
  abstractions.

## Tech Stack & Architecture

- **Frontend:** React + TypeScript (Vite) + `react-router-dom`
- **Backend:** Node.js + Express + TypeScript + `mongoose` + `zod`
- **Database:** MongoDB 7 (containerized via Docker Compose with `mongo-init.js` seed data)
- **Testing:** Playwright (`@playwright/test`) in TypeScript for both API and GUI tests
- **Infrastructure:** Docker & Docker Compose (`frontend`, `backend`, `mongodb`)

## MongoDB Collections & Schemas

1. **`questions`**
    - `question_id`: `string` (unique, e.g., `"Q-001"`)
    - `category`: `string` (e.g., `"TypeScript"`, `"React"`, `"General"`)
    - `active`: `boolean` (default: `true`)
    - `created_dated`: `Date` (default: `Date.now`)
    - `question`: `string`
    - `choice`: `{ a: string, b: string, c: string, d: string }`
    - `answer`: `'a' | 'b' | 'c' | 'd'`

2. **`assignment`**
    - `assignmentId`: `string` (unique, e.g., `"ASN-001"`)
    - `assignmentName`: `string`
    - `level`: `'Beginner' | 'Intermediate' | 'Advanced'`
    - `questionIds`: `string[]` (references `questions.question_id`)

3. **`candidate_results`**
    - `candidateid`: `string` (e.g., `"CAND-101"`)
    - `assignmentId`: `string` (references `assignment.assignmentId`)
    - `question_id`: `string` (references `questions.question_id`)
    - `answer_selected`: `'a' | 'b' | 'c' | 'd'`
    - `result`: `boolean` (`true` when `answer_selected === question.answer`, else `false`)

## 5-Page Frontend Routes

1. **`/` (Dashboard):** Summary counts (total questions, active questions, total assignments, total submissions) +
   navigation links.
2. **`/questions` (Question Bank):** HTML table of questions with category filter dropdown, Active/Inactive toggle
   button, and Delete button.
3. **`/questions/new` (Create Question):** Controlled `useState` form for `question_id`, `category`, `question`, choices
   `a–d`, and radio buttons for `answer`.
4. **`/assignments` (Manage Assignments):** List of assignments (showing name, `level`, question count, and "Start Quiz"
   link) + form to create an assignment with `level` select and active question checkboxes.
5. **`/assignments/:id/run` (Take Quiz):** Input for `candidateid`, step-by-step question flow using `useState`, submits
   answers to `POST /api/results`, and shows pass/fail score summary.

## Iterative Execution Protocol

We are building this in **6 iterations**.

- **Complete ONLY ONE iteration per turn** and stop so the developer can run and verify the tests.
- Every iteration response must contain:
    1. **Iteration Checklist & Key Concepts:** Files created/updated and 2–3 TypeScript/React concepts explained simply.
    2. **Minimal Code Implementation:** Complete, working code adhering to the no-over-engineering rule.
    3. **Playwright TypeScript Test & Run Commands:** Exact terminal commands to run the containers and pass the
       automated API or GUI test for that iteration.

### Iteration Roadmap

- **Iteration 1:** Root structure, `docker-compose.yml` (Mongo 7 + `mongo-init.js` seed data), and minimal
  `backend/src/index.ts` with `GET /api/health`. Test: Playwright API health check.
- **Iteration 2:** `backend/src/models.ts`, `backend/src/validation.ts`, and `backend/src/routes.ts` for `questions`,
  `assignments`, and `candidate_results`. Test: Playwright API CRUD + result grading tests.
- **Iteration 3:** Vite React TS setup in `/frontend`, `src/types.ts`, `src/api.ts`, Navbar, **Page 1 (`/`)**, and
  **Page 2 (`/questions`)** + add `frontend` to `docker-compose.yml`. Test: Playwright GUI table & toggle tests.
- **Iteration 4:** **Page 3 (`/questions/new`)** controlled form with client-side validation. Test: Playwright GUI
  validation & question creation tests.
- **Iteration 5:** **Page 4 (`/assignments`)** list + create assignment form (`level` + question checkboxes). Test:
  Playwright GUI assignment creation test.
- **Iteration 6:** **Page 5 (`/assignments/:id/run`)** interactive quiz with `candidateid` persistence to
  `candidate_results`. Test: Full E2E Playwright GUI + API verification test.
