import { applyD1Migrations, reset } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach, inject } from "vitest";

beforeEach(async () => {
  await reset();
  await applyD1Migrations(env.DB, inject("migrations"));
});
