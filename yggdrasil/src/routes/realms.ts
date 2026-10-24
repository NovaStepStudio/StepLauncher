// Reserva del namespace `/realms/*`: hoy SIN backend (ver ADR-Y13).
// Responde 501 con forma Yggdrasil (no un 404 genérico) para que el agent
// distinga "reservado sin implementar" de "ruta inexistente", y para que el
// futuro backend tenga un hogar definido sin chocar con otros routers.

import type { Context } from "hono";
import type { YggEnv } from "../types/app";

/** Toda petición bajo `/realms/*`, en cualquier método. */
export function realmsReserved(c: Context<YggEnv>) {
  return c.json(
    {
      error: "UnsupportedOperationException",
      errorMessage: "Realms no está disponible en este servidor.",
    },
    501,
  );
}
