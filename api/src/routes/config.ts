// Configuración inicial pública de la API para el launcher.
// Sin auth: permite al launcher descubrir la versión a usar y el endpoint de Yggdrasil.

import { Hono } from "hono";
import type { AppEnv } from "../types/app";
import { getEnv } from "../env";
import { ok, fail } from "../lib/respond";
import { rateLimit, rateLimitPresets } from "../middleware/rate-limit";

export const configRoutes = new Hono<AppEnv>();

configRoutes.get("/config", rateLimit(rateLimitPresets.public), (c) => {
  try {
    getEnv(c);
    return ok(c, {
      schemaVersion: "v1",
      provider: "steplauncher",
      version: "v1",
      stepLauncherApiVersion: "v1",
    });
  } catch {
    return fail(c, { code: "server_misconfigured", message: "Servicio no disponible.", status: 500 });
  }
});