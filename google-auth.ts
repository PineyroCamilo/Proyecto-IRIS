import { z } from "zod";

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  token_type: z.string(),
  scope: z.string().optional(),
});

export class MissingGoogleCredentialsError extends Error {
  constructor() {
    super("Las credenciales OAuth de Google no están configuradas.");
    this.name = "MissingGoogleCredentialsError";
  }
}

export async function getGoogleAccessToken(env: Env): Promise<string> {
  if (
    !env.GOOGLE_CLIENT_ID.trim() ||
    !env.GOOGLE_CLIENT_SECRET.trim() ||
    !env.GOOGLE_REFRESH_TOKEN.trim()
  ) {
    throw new MissingGoogleCredentialsError();
  }
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    refresh_token: env.GOOGLE_REFRESH_TOKEN,
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    throw new Error(`Google OAuth respondió HTTP ${response.status}.`);
  }
  const parsed = tokenSchema.safeParse(await response.json());
  if (!parsed.success)
    throw new Error("La respuesta OAuth de Google no tiene el formato esperado.");
  return parsed.data.access_token;
}
