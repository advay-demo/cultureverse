import { BadRequestException } from "@nestjs/common";
import type { z } from "@cultureverse/validation";

export function parseWithZod<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join(".") || "root",
      message: issue.message,
    }));
    throw new BadRequestException({
      message: "Validation failed",
      details,
    });
  }
  return result.data;
}
