// Descubrimiento OpenAPI 3.1: expone el documento en varias formas para tooling.
import { Hono } from "hono";
import type { AppEnv } from "../types/app";
import { buildOpenApi } from "../lib/openapi";

export const openapiRoutes = new Hono<AppEnv>();

openapiRoutes.get("/openapi.json", (c) => c.json(buildOpenApi()));
openapiRoutes.get("/v1/openapi.json", (c) => c.json(buildOpenApi("v1")));