import express, { type Express, type Router } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { errorHandlerMiddleware } from "../../presentation/middleware/error-handler.middleware.js";
import { notFoundMiddleware } from "../../presentation/middleware/not-found.middleware.js";

export interface ExpressAppOptions {
  apiRouter: Router;
  corsOrigin?: string;
}

export function createExpressApp({ apiRouter, corsOrigin = "http://localhost:3000" }: ExpressAppOptions): Express {
  const app = express();

  app.use(
    cors({
      origin: corsOrigin,
      credentials: true,
    }),
  );

  app.use(express.json());
  app.use(cookieParser());

  // Mount API router
  app.use("/api", apiRouter);

  // 404 for unmatched routes
  app.use(notFoundMiddleware);

  // Centralized Error Handling
  app.use(errorHandlerMiddleware);

  return app;
}
