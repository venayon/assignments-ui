import express from "express";
import mongoose from "mongoose";

const app = express();
const port = Number(process.env.PORT ?? 3001);
const mongodbUri =
  process.env.MONGODB_URI ?? "mongodb://localhost:27017/assignments";

app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({
    status: "ok",
    mongodb: mongoose.connection.readyState === 1 ? "connected" : "disconnected"
  });
});

async function start(): Promise<void> {
  await mongoose.connect(mongodbUri);
  app.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}`);
  });
}

start().catch((error: unknown) => {
  console.error("Failed to start backend", error);
  process.exit(1);
});
