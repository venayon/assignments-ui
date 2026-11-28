# Assignments App Help

## Current status

This project is being built in six iterations. Iterations 1 and 2 are implemented:

- A Node.js and TypeScript backend using Express, Mongoose, and Zod.
- MongoDB 7, connected through Mongoose, with seeded sample questions and an assignment.
- Docker Compose configuration for the backend and database.
- A `GET /api/health` endpoint.
- CRUD endpoints for questions and assignments.
- Result submission and grading endpoints. Each answer is stored in `candidate_results`.
- Interactive Swagger UI at `/api/docs`, backed by an OpenAPI 3.0 specification.
- Playwright API tests for health, CRUD, validation, and result grading.

There is not a frontend yet. Swagger UI provides interactive API documentation, while the dashboard and other app pages are planned for later iterations.

## Technologies

| Technology | Use |
| --- | --- |
| Node.js | Runs the backend JavaScript. |
| TypeScript | Adds static types to the backend code. |
| Express 5 | Handles HTTP routes, including `/api/health`. |
| Mongoose | Connects the backend to MongoDB. |
| Zod | Validates API request bodies and returns structured validation errors. |
| OpenAPI 3.0 + Swagger UI | Documents the API and provides an interactive browser interface for trying endpoints. |
| MongoDB 7 | Stores application data in the `assignments` database. |
| Docker Compose | Starts MongoDB and the backend together. |
| Playwright | Runs the API health, CRUD, and grading tests. |

## Design decisions

- **Keep the first iteration small:** it establishes the database, backend, and health check before adding API features or a UI.
- **Run the backend and database in containers:** Compose connects the backend to MongoDB using the service name `mongodb`. The backend is available on port `3001`; MongoDB is published on port `27017`.
- **Connect to MongoDB before listening:** the backend exits with an error if it cannot establish its database connection, rather than reporting a healthy service that cannot use its database.
- **Expose database connection status in the health response:** `/api/health` returns `status: "ok"` and the Mongoose connection state.
- **Seed initial sample data with Mongo's init directory:** `mongo-init.js` populates sample questions and an assignment when MongoDB initializes a new data directory. MongoDB only runs these initialization scripts when the data directory is empty.
- **Validate request bodies with Zod:** invalid input returns HTTP 400 with a list of validation issues; duplicate IDs return HTTP 409.
- **Use the documented collection names and IDs:** questions use `question_id`, assignments use `assignmentId`, and results are stored as one graded document per answer in `candidate_results`.
- **Protect assignment references:** assignments can only contain existing active questions, and a question used by an assignment cannot be deleted.
- **Require complete quiz submissions:** a result submission must provide exactly one answer for every question in its assignment. The response includes correct-answer count and score percentage; no pass/fail threshold is configured yet.
- **Use Playwright for API-level checks:** tests verify behavior over HTTP and do not require a browser UI.
- **Publish an OpenAPI document and Swagger UI:** the API contract is available at `/api/openapi.json`, and `/api/docs` renders it with interactive request controls.

## Start the app

From the project root:

```bash
docker compose up --build -d
```

The first startup may take a little longer while Docker downloads the MongoDB image and builds the backend.

To follow service logs:

```bash
docker compose logs -f backend mongodb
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
{"status":"ok","mongodb":"connected"}
```

Check MongoDB directly and count the seeded records:

```bash
docker compose exec mongodb mongosh assignments --quiet --eval \
  'printjson({questions: db.questions.countDocuments(), assignments: db.assignment.countDocuments(), results: db.candidate_results.countDocuments()})'
```

On a new database volume, the seed data includes three questions, one assignment, and no candidate results. If the collections are empty, check the MongoDB startup logs and whether the data volume was already initialized:

```bash
docker compose logs mongodb
```

## Run the tests

From the project root, install the Playwright test dependencies once and run the test:

```bash
(cd tests && npm install && npm test)
```

The test expects MongoDB and the backend to be running. It checks that `GET /api/health` succeeds and returns `status: "ok"` with `mongodb: "connected"`.

The API tests also cover:

- Question create, read, update, filter, and delete.
- Assignment create, read, update, and delete, including preventing deletion of an assigned question.
- Input validation and complete answer submissions with persisted grading results.

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Report backend and MongoDB status. |
| `GET` | `/api/questions` | List questions; optional `category` and `active=true/false` filters. |
| `POST` | `/api/questions` | Create a question. |
| `GET` | `/api/questions/:questionId` | Read a question by its `question_id`. |
| `PATCH` | `/api/questions/:questionId` | Update one or more question fields. |
| `DELETE` | `/api/questions/:questionId` | Delete a question not referenced by an assignment. |
| `GET` | `/api/assignments` | List assignments. |
| `POST` | `/api/assignments` | Create an assignment using active question IDs. |
| `GET` | `/api/assignments/:assignmentId` | Read an assignment. |
| `PATCH` | `/api/assignments/:assignmentId` | Update assignment fields. |
| `DELETE` | `/api/assignments/:assignmentId` | Delete an assignment. |
| `POST` | `/api/results` | Grade and store a complete assignment submission. |
| `GET` | `/api/results` | List results; optional `candidateid` and `assignmentId` filters. |
| `DELETE` | `/api/results/:resultId` | Delete a stored result record by MongoDB ID. |

## Swagger API documentation

With the containers running, open the interactive API documentation at:

<http://localhost:3001/api/docs>

The raw OpenAPI document is available at:

<http://localhost:3001/api/openapi.json>

In Swagger UI, expand an endpoint, choose **Try it out**, enter any required parameters or request body, then choose **Execute**. Requests are sent to the local backend.

Example question creation:

```bash
curl -X POST http://localhost:3001/api/questions \
  -H 'Content-Type: application/json' \
  -d '{
    "question_id": "Q-101",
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

The interactive API documentation is available at:

<http://localhost:3001/api/docs>

The backend health JSON is still available at:

<http://localhost:3001/api/health>
