import { randomUUID } from "node:crypto";
import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";

export type RequestWithId = Request & { requestId?: string };

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  use(req: RequestWithId, res: Response, next: NextFunction) {
    const requestId =
      typeof req.headers["x-request-id"] === "string" && req.headers["x-request-id"].length > 0
        ? req.headers["x-request-id"].slice(0, 64)
        : randomUUID();
    req.requestId = requestId;
    res.setHeader("x-request-id", requestId);

    const start = performance.now();
    res.on("finish", () => {
      const durationMs = Number((performance.now() - start).toFixed(2));
      console.log(
        JSON.stringify({
          level: "info",
          event: "http_request",
          requestId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs,
        }),
      );
    });
    next();
  }
}
