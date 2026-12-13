// Entrada del Worker Yggdrasil: tubería global + routers del protocolo.
// Orden: request-id → security-headers → CORS → rutas → 404 → errores.
// Formatos Yggdrasil en todo (nada del sobre `ok()`/`fail()` de `api/`).

import { Hono } from "hono";
import type { YggEnv } from "./types/app";
import { requestId } from "./middleware/request-id";
import { securityHeaders } from "./middleware/security-headers";
import { openCors } from "./middleware/cors";
import { authserver } from "./routes/authserver";
import { sessionserver } from "./routes/sessionserver";
import { profilesApi } from "./routes/profiles";
import { texturesApi } from "./routes/textures";
import { cloaksApi, legacyApi, rootLegacyApi } from "./routes/legacy";
import { profileByNameApi } from "./routes/profilebyname";
import { stepApi } from "./routes/step";
import { accountApi } from "./routes/account";
import { friendsApi } from "./routes/friends";
import { realmsReserved } from "./routes/realms";
import { metaHandler } from "./routes/meta";
import { getEnv } from "./env";
import { derivePublicPem } from "./lib/crypto";

const app = new Hono<YggEnv>();

app.use("*", requestId());
app.use("*", securityHeaders());
app.use("*", openCors());

// Metadatos authlib-injector en la raíz (descubrimiento + ALI).
app.get("/", metaHandler);

// El pre-verify del launcher hace GET a la URL configurada esperando 200:
// si configuran la URL con sufijo `/authserver`, también responde metadatos.
app.get("/authserver", metaHandler);

// Dominios del protocolo con prefijos Mojang.
app.route("/authserver", authserver);
app.route("/sessionserver", sessionserver);
app.route("/api", profilesApi);

// Texturas del juego (URLs estables por hash + JSON por nombre, con caché).
app.route("/textures", texturesApi);

// Funciones propias del juego (interruptores + amigos para el agent).
app.route("/step", stepApi);

// Amigos y presencia estilo Yggdrasil (Bearer) para el agent en el juego.
app.route("/friends", friendsApi);

// Namespace reservado: sin backend hoy (501 con forma Yggdrasil).
app.all("/realms", realmsReserved);
app.all("/realms/*", realmsReserved);

// API legacy de skins para juegos viejos (`skins.minecraft.net/...`).
app.route("/skins", legacyApi);

// Formas legacy en la RAÍZ (`/MinecraftSkins/*`, `/MinecraftCloaks/*`):
// mapeo directo de clientes/parches pre-1.8 y del polyfill con
// `feature.legacy_skin_api=true`. Sin catch-all para no sombrear routers.
app.route("/", rootLegacyApi);

// Cuenta del launcher (dashboard in-app): ajustes, salud, renombrar,
// subir skin/capa y borrar la cuenta. Va antes que `/profile/:name`.
app.route("/", accountApi);

// Perfil por nombre estilo Ely.by (`/profile/:name`, para launchers/plugins).
app.route("/profile", profileByNameApi);

// Capas por nombre, estilo Ely.by (para launchers, plugins y depuración).
app.route("/cloaks", cloaksApi);

// Clave pública para verificar firmas (formato PEM, como Ely.by).
// Útil para plugins de servidor y para depurar (`diff` contra `GET /`).
app.get("/signature-verification-key.pem", async (c) => {
  let env;
  try {
    env = getEnv(c);
  } catch {
    return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
  }
  const pub = await derivePublicPem(env.signPrivateKeyPem);
  if (!pub) {
    return c.json({ error: "InternalError", errorMessage: "Sin clave configurada." }, 500);
  }
  c.header("Content-Type", "application/x-pem-file");
  return c.body(pub, 200);
});

// 404 con forma Yggdrasil (el launcher lo distingue por `error`).
app.notFound((c) => {
  return c.json({ error: "Not Found", errorMessage: "Recurso no encontrado." }, 404);
});

// Errores no controlados: genéricos, sin stack ni secretos al cliente.
app.onError((err, c) => {
  const id = (c.get("requestId") as string | undefined) ?? "sin-id";
  console.error(`[${id}] error no controlado:`, err?.message ?? err);
  const mensajeError = (err as Error)?.message ?? "";
  if (mensajeError.startsWith("server_misconfigured")) {
    // El detalle ya quedó en el log de arriba. Al cliente solo se le muestra
    // en local (nombres de variables, nunca valores); en producción, genérico.
    const detalle = mensajeError.slice("server_misconfigured:".length).trim();
    const esLocal = ((c.env as { API_ENV?: string }).API_ENV ?? "") === "local";
    return c.json(
      {
        error: "InternalError",
        errorMessage: esLocal && detalle ? `Servicio no disponible. Faltan variables: ${detalle}.` : "Servicio no disponible.",
      },
      500,
    );
  }
  return c.json({ error: "InternalError", errorMessage: "Error interno." }, 500);
});

export default app;
