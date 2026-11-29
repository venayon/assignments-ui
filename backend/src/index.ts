import express from "express";
import mongoose from "mongoose";
import swaggerUi from "swagger-ui-express";
import {ZodError} from "zod";
import {openApiDocument} from "./openapi.js";
import {apiRouter} from "./routes.js";
import {migrateResults} from "./migrate-results.js";

const app = express();
const port = Number(process.env.PORT ?? 3001);
const mongodbUri =
    process.env.MONGODB_URI ?? "mongodb://localhost:27017/assignments";

app.use(express.json());
app.use("/api", apiRouter);

app.get("/api/health", (_request, response) => {
    response.json({
        status: "ok",
        mongodb:
            mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    });
});

app.get("/api/openapi.json", (_request, response) => {
    response.json(openApiDocument);
});

app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {customSiteTitle: "Assignments API Docs"}),
);

app.use(
    (
        error: unknown,
        _request: express.Request,
        response: express.Response,
        _next: express.NextFunction,
    ) => {
        if (error instanceof ZodError) {
            response.status(400).json({
                error: "Validation failed",
                details: error.issues.map((issue) => ({
                    path: issue.path.join("."),
                    message: issue.message,
                })),
            });
            return;
        }

        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === 11000
        ) {
            response
                .status(409)
                .json({error: "A record with that ID already exists"});
            return;
        }

        console.error("Request failed", error);
        response.status(500).json({error: "Internal server error"});
    },
);

async function start(): Promise<void> {
    await mongoose.connect(mongodbUri);
    await migrateResults();
    app.listen(port, () => {
        console.log(`Backend listening on http://localhost:${port}`);
    });
}

start().catch((error: unknown) => {
    console.error("Failed to start backend", error);
    process.exit(1);
});
