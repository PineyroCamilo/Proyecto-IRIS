import type { ApiEnvelope, ApiFailure } from "./types";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let failure: ApiFailure | null = null;
    try {
      failure = (await response.json()) as ApiFailure;
    } catch {
      failure = null;
    }
    throw new ApiClientError(
      response.status,
      failure?.error.code ?? "request_failed",
      failure?.error.message ?? "La solicitud no pudo completarse.",
    );
  }
  const envelope = (await response.json()) as ApiEnvelope<T>;
  return envelope.data;
}

export async function apiGet<T>(path: string): Promise<T> {
  return parseResponse<T>(await fetch(path, { headers: { Accept: "application/json" } }));
}

export async function apiSend<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<T> {
  const init: RequestInit = {
    method,
    headers:
      body === undefined
        ? { Accept: "application/json" }
        : {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
  };
  if (body !== undefined) init.body = JSON.stringify(body);
  const response = await fetch(path, init);
  return parseResponse<T>(response);
}
