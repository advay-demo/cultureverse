import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import type { Request, Response } from "express";

@Catch()
export class JsonExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const rawBody = isHttp ? exception.getResponse() : null;

    let message = "Internal server error";
    let details: unknown;

    if (typeof rawBody === "string") {
      message = rawBody;
    } else if (rawBody && typeof rawBody === "object") {
      const obj = rawBody as Record<string, unknown>;
      message =
        typeof obj.message === "string"
          ? obj.message
          : Array.isArray(obj.message)
            ? obj.message.join("; ")
            : message;
      details = obj.details;
    } else if (exception instanceof Error && !isHttp) {
      // Log full detail server-side without leaking internals to clients
      console.error(
        JSON.stringify({
          level: "error",
          requestId: request.requestId,
          path: request.url,
          error: exception.message,
          stack: exception.stack,
        }),
      );
    }

    response.status(status).json({
      statusCode: status,
      error: isHttp ? HttpStatus[status] ?? "ERROR" : "INTERNAL_SERVER_ERROR",
      message,
      ...(details !== undefined ? { details } : {}),
      path: request.url,
      requestId: request.requestId ?? null,
      timestamp: new Date().toISOString(),
    });
  }
}
