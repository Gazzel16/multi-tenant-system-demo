import express, { type ErrorRequestHandler } from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { routesRouter } from "@/server/routes";
import { PaginationError } from "@/server/lib/pagination";
import { UPLOADS_ROOT } from "@/server/lib/variant-photo";
import { createOriginMiddleware } from "@/server/security/middleware";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(createOriginMiddleware());
  // Variant photo create/update still posts a data URL in JSON for the demo.
  app.use(express.json({ limit: "3mb" }));
  app.use(cookieParser());
  app.use(
    "/uploads",
    express.static(UPLOADS_ROOT, { fallthrough: false, maxAge: "1d" }),
  );
  app.use(routesRouter);
  const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof PaginationError) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (error?.type === "entity.parse.failed") {
      res.status(400).json({ error: "Request body must be valid JSON." });
      return;
    }
    if (error?.type === "entity.too.large") {
      res.status(413).json({ error: "Request body is too large." });
      return;
    }
    console.error("API request failed:", error);
    res.status(500).json({ error: "The request could not be completed." });
  };
  app.use(handleError);
  return app;
}
