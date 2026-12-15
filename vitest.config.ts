import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const migrations = await readD1Migrations("./migrations");
  return {
    plugins: [
      cloudflareTest({
        remoteBindings: false,
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: {
            APP_ENV: "test",
            DEV_AUTH_EMAIL: "",
            CF_ACCESS_TEAM_DOMAIN: "",
            CF_ACCESS_AUD: "",
            GOOGLE_CLIENT_ID: "",
            GOOGLE_CLIENT_SECRET: "",
            GOOGLE_REFRESH_TOKEN: "",
          },
        },
      }),
    ],
    test: {
      setupFiles: ["./test/setup.ts"],
      provide: { migrations },
    },
  };
});

declare module "vitest" {
  export interface ProvidedContext {
    migrations: Awaited<ReturnType<typeof readD1Migrations>>;
  }
}
