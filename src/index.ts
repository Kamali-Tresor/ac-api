import "dotenv/config";
import express, { Request, Response } from "express";
import cors from "cors";
import compression from "compression";
import { connectDB } from "./config/prisma.js";
import v1Router from "./routes/v1/index.js";
import { generalLimiter, applyStrictToPost } from "./middlewares/rateLimiter.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { setupSwagger } from "./config/swagger.js";
import morgan from "morgan";

const app = express();
const PORT = Number(process.env["PORT"]) || 4000;
const API_URL = process.env["API_URL"];

// CORS — must be first, before any other middleware
app.use(
  cors({
    origin: process.env["CORS_ORIGIN"] || "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(
  process.env["NODE_ENV"] === "production" ? morgan("combined") : morgan("dev"),
);
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use(generalLimiter);
app.use(applyStrictToPost);

setupSwagger(app);

app.get("/health", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date(),
  });
});
app.use("/api/v1", v1Router);

app.use((req: Request, res: Response) => {
  res.status(404).json({ error: "Route not found" });
});

app.use(errorHandler); // must be last

async function main() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server running on ${API_URL}`);
  });
}

main();
