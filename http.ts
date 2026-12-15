import type { ZodType } from "zod";

const MAX_JSON_BYTES = 64 * 1024;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details: unknown = undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function json<T>(data: T, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return Response.json({ data }, { ...init, headers });
}

export function errorResponse(error: unknown, request: Request): Response {
  if (error instanceof ApiError) {
    return Response.json(
      { error: { code: error.code, message: error.message, details: error.details } },
      {
        status: error.status,
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "application/json; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }

  const message = error instanceof Error ? error.message : String(error);
  const isConflict = /UNIQUE constraint failed|product code is immutable/i.test(message);
  console.error(
    JSON.stringify({
      message: "request failed",
      error: message,
      method: request.method,
      path: new URL(request.url).pathname,
    }),
  );

  return Response.json(
    {
      error: {
        code: isConflict ? "conflict" : "internal_error",
        message: isConflict
          ? "Ya existe un registro con ese identificador."
          : "Ocurrió un error interno.",
      },
    },
    {
      status: isConflict ? 409 : 500,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

async function readBoundedText(request: Request): Promise<string> {
  const contentLength = request.headers.get("Content-Length");
  if (contentLength && Number(contentLength) > MAX_JSON_BYTES) {
    throw new ApiError(413, "payload_too_large", "El cuerpo supera el máximo de 64 KiB.");
  }
  if (!request.body) return "";

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    total += chunk.value.byteLength;
    if (total > MAX_JSON_BYTES) {
      await reader.cancel();
      throw new ApiError(413, "payload_too_large", "El cuerpo supera el máximo de 64 KiB.");
    }
    text += decoder.decode(chunk.value, { stream: true });
  }
  return text + decoder.decode();
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const contentType = request.headers.get("Content-Type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new ApiError(415, "unsupported_media_type", "Se requiere Content-Type application/json.");
  }

  const raw = await readBoundedText(request);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ApiError(400, "invalid_json", "El JSON no es válido.");
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new ApiError(
      422,
      "validation_error",
      "Los datos enviados no son válidos.",
      result.error.issues,
    );
  }
  return result.data;
}

export function requiredId(value: string | undefined): string {
  if (!value) throw new ApiError(400, "missing_id", "Falta el identificador del recurso.");
  return value;
}
