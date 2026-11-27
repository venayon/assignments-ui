# Assignments App Help

## Current status

This project is being built in six iterations. The current setup is Iteration 1:

- A Node.js and TypeScript backend using Express.
- MongoDB 7, connected through Mongoose.
- Docker Compose configuration for the backend and database.
- A `GET /api/health` endpoint.
- A Playwright API test for the health endpoint.

There is not a frontend yet, so there is no app UI to browse at this stage. Open the health endpoint in a browser to see the running backend's JSON response.

## Technologies

| Technology | Use |
| --- | --- |
| Node.js | Runs the backend JavaScript. |
| TypeScript | Adds static types to the backend code. |
| Express 5 | Handles HTTP routes, including `/api/health`. |
| Mongoose | Connects the backend to MongoDB. |
| Zod | Included as the planned request-validation library for later iterations. |
| MongoDB 7 | Stores application data in the `assignments` database. |
| Docker Compose | Starts MongoDB and the backend together. |
| Playwright | Runs the API health check test. |

## Design decisions

- **Keep the first iteration small:** it establishes the database, backend, and health check before adding API features or a UI.
- **Run the backend and database in containers:** Compose connects the backend to MongoDB using the service name `mongodb`. The backend is available on port `3001`; MongoDB is published on port `27017`.
- **Connect to MongoDB before listening:** the backend exits with an error if it cannot establish its database connection, rather than reporting a healthy service that cannot use its database.
- **Expose database connection status in the health response:** `/api/health` returns `status: "ok"` and the Mongoose connection state.
- **Seed initial sample data with Mongo's init directory:** `mongo-init.js` populates sample questions and an assignment when MongoDB initializes a new data directory. MongoDB only runs these initialization scripts when the data directory is empty.
- **Use Playwright for an API-level check:** the health test verifies both the HTTP response and the database connection status without requiring a browser UI.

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

To compile the backend TypeScript:

```bash
(cd backend && npm install && npm run build)
```

## View in a browser

With the containers running, open:

<http://localhost:3001/api/health>

The page displays the backend health JSON. The dashboard and other frontend pages are not implemented yet; they are planned for later iterations.
