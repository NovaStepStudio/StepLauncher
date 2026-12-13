// Router v1: único punto de montaje. Solo salud, auth y cuenta (ADR-018).
// Nada de notificaciones, amigos, presencia ni comunidad: la cuenta y punto.

import { Hono } from "hono";
import type { AppEnv } from "../../types/app";
import { healthRoutes } from "./health";
import { accountRoutes } from "./accounts";
import { authRoutes } from "./auth";
import { serviceRoutes } from "./service";

export const v1 = new Hono<AppEnv>();

v1.route("/health", healthRoutes);
v1.route("/auth", authRoutes);
v1.route("/accounts", accountRoutes);
v1.route("/service", serviceRoutes);
