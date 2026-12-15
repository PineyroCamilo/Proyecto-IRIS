import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Role, Session } from "../src/lib/types";
import { ApiError } from "./http";

interface UserRow {
  email: string;
  displayName: string;
  role: Role;
}

const writableRoles = new Set<Role>(["owner", "admin"]);

async function findUser(email: string, env: Env): Promise<UserRow | null> {
  return env.DB.prepare(
    `SELECT email, display_name AS displayName, role
     FROM users
     WHERE lower(email) = lower(?) AND active = 1`,
  )
    .bind(email)
    .first<UserRow>();
}

function localSession(env: Env): Session {
  const email = env.DEV_AUTH_EMAIL.trim();
  if (!email) {
    throw new ApiError(
      401,
      "dev_auth_disabled",
      "La identidad local de desarrollo no está configurada.",
    );
  }
  return {
    email,
    role: "owner",
    displayName: "Owner local",
    environment: env.APP_ENV,
  };
}

async function accessEmail(request: Request, env: Env): Promise<string> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const teamHost = env.CF_ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!token || !teamHost || !env.CF_ACCESS_AUD) {
    throw new ApiError(
      401,
      "unauthorized",
      "Cloudflare Access no está configurado o no autenticó la solicitud.",
    );
  }

  const issuer = `https://${teamHost}`;
  if (!teamHost.endsWith(".cloudflareaccess.com") || teamHost.includes("/")) {
    throw new ApiError(401, "unauthorized", "El dominio de Cloudflare Access no es válido.");
  }
  const jwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      audience: env.CF_ACCESS_AUD,
    });
    if (typeof payload.email !== "string" || payload.email.length === 0) {
      throw new ApiError(401, "unauthorized", "El token de Access no contiene un correo válido.");
    }
    return payload.email;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(401, "unauthorized", "El token de Cloudflare Access no es válido.");
  }
}

export async function authenticate(request: Request, env: Env): Promise<Session> {
  const appEnv = String(env.APP_ENV);
  if (appEnv === "development") {
    const hostname = new URL(request.url).hostname;
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]") {
      return localSession(env);
    }
    throw new ApiError(
      401,
      "dev_auth_blocked",
      "El acceso de desarrollo solo funciona en localhost.",
    );
  }

  const email =
    appEnv === "test"
      ? (request.headers.get("X-IRIS-Test-Email") ?? env.DEV_AUTH_EMAIL)
      : await accessEmail(request, env);
  if (!email) throw new ApiError(401, "unauthorized", "No se encontró una identidad autenticada.");

  const user = await findUser(email, env);
  if (!user) {
    throw new ApiError(403, "forbidden", "La identidad no tiene acceso activo a IRIS.");
  }
  return { ...user, environment: appEnv };
}

export function requireWrite(session: Session): void {
  if (!writableRoles.has(session.role)) {
    throw new ApiError(403, "forbidden", "El rol actual no permite modificar datos.");
  }
}
