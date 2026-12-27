import { bindings, defineConfig, triggers } from "cf/config";
import * as worker from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "regenboog-keukenplanner",
    entrypoint: worker,
    compatibilityDate: "2026-12-27",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    env: {
      DB: bindings.d1({
        id: "6910f533-ecb1-4402-9aa8-0dab054ed3c9",
        name: "regenboog-keukenplanner",
      }),
      APP_ACCESS_PIN: bindings.secret(),
      APP_SESSION_SECRET: bindings.secret(),
      APP_PIN_LIMITER_SECRET: bindings.secret(),
      APP_SESSION_HOURS: bindings.text("12"),
    },
    triggers: [
      triggers.scheduled({ schedule: "17 3 * * *" }),
    ],
    observability: {
      enabled: true,
      redactQueryString: true,
      logs: { enabled: true, persist: true },
      traces: { enabled: true, persist: true },
    },
  },
});
