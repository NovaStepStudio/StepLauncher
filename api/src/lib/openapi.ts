// Generador de documento OpenAPI 3.1 para la API de StepLauncher.
// Fuente única de verdad para /openapi.json y /v1/openapi.json.
// Los esquemas de entrada son intencionalmente resumidos (referencia los contratos
// Zod en src/schemas); el detalle exacto está en docs/api/v1/.

export type ApiVersion = "v1";

interface ParamSpec {
  name: string;
  in: "path" | "query" | "header";
  required?: boolean;
  description?: string;
  schema: Record<string, unknown>;
}

interface BodySpec {
  description?: string;
  required?: boolean;
  content: Record<string, { schema: Record<string, unknown> }>;
}

interface RouteSpec {
  versions: ApiVersion[];
  path: string; // ruta relativa al prefijo de versión, con {param}
  method: "get" | "post" | "patch" | "put" | "delete";
  tag: string;
  summary: string;
  description?: string;
  operationId?: string;
  auth: boolean;
  params?: ParamSpec[];
  body?: BodySpec;
  responses?: Record<string, unknown>;
}

const jsonBody = (schema: Record<string, unknown>, required = true): BodySpec => ({
  required,
  content: { "application/json": { schema } },
});

const multipartBody = (fields: Record<string, unknown>, required = true): BodySpec => ({
  required,
  content: { "multipart/form-data": { schema: { type: "object", properties: fields } } },
});

const standardResponses = (auth: boolean, extras: string[] = []): Record<string, unknown> => {
  const r: Record<string, unknown> = {
    200: {
      description: "Operación correcta.",
      content: { "application/json": { schema: { $ref: "#/components/schemas/OkEnvelope" } } },
    },
    400: {
      description: "Petición inválida o validación fallida.",
      content: { "application/json": { schema: { $ref: "#/components/schemas/FailEnvelope" } } },
    },
    500: {
      description: "Error interno.",
      content: { "application/json": { schema: { $ref: "#/components/schemas/FailEnvelope" } } },
    },
  };
  if (auth) {
    r[401] = {
      description: "No autenticado o token inválido.",
      content: { "application/json": { schema: { $ref: "#/components/schemas/FailEnvelope" } } },
    };
    r[404] = {
      description: "Recurso no encontrado.",
      content: { "application/json": { schema: { $ref: "#/components/schemas/FailEnvelope" } } },
    };
  }
  for (const code of extras) {
    if (code === "403") r[403] = { description: "Acción no permitida.", content: { "application/json": { schema: { $ref: "#/components/schemas/FailEnvelope" } } } };
    if (code === "409") r[409] = { description: "Conflicto (recurso duplicado o estado incompatible).", content: { "application/json": { schema: { $ref: "#/components/schemas/FailEnvelope" } } } };
    if (code === "429") r[429] = { description: "Demasiadas peticiones (rate limit).", content: { "application/json": { schema: { $ref: "#/components/schemas/FailEnvelope" } } } };
  }
  return r;
};

const routes: RouteSpec[] = [
  // Health
  { versions: ["v1"], path: "/health", method: "get", tag: "health", summary: "Sonda de salud y versión.", auth: false, responses: standardResponses(false) },

  // Auth (sin confirmación de correo, ADR-018)
  { versions: ["v1"], path: "/auth/register", method: "post", tag: "auth", summary: "Alta con email + usuario + contraseña (sin confirmación; sesión inmediata).", auth: false, body: jsonBody({ email: { type: "string", format: "email" }, username: { type: "string", minLength: 3, maxLength: 20 }, password: { type: "string", minLength: 8, maxLength: 72 } }), responses: standardResponses(false, ["409"]) },
  { versions: ["v1"], path: "/auth/login", method: "post", tag: "auth", summary: "Login con email o usuario.", auth: false, body: jsonBody({ identifier: { type: "string" }, password: { type: "string" } }), responses: standardResponses(false, ["401", "403"]) },
  { versions: ["v1"], path: "/auth/refresh", method: "post", tag: "auth", summary: "Renovar sesión con refresh_token.", auth: false, body: jsonBody({ refreshToken: { type: "string" } }), responses: standardResponses(true, ["401"]) },
  { versions: ["v1"], path: "/auth/logout", method: "post", tag: "auth", summary: "Revocar sesión actual.", auth: true, responses: standardResponses(true) },

  // Cuenta propia
  { versions: ["v1"], path: "/accounts/me", method: "get", tag: "accounts", summary: "Perfil propio.", auth: true, responses: standardResponses(true) },
  { versions: ["v1"], path: "/accounts/me", method: "patch", tag: "accounts", summary: "Cambiar username y/o bio.", auth: true, body: jsonBody({ username: { type: "string", minLength: 3, maxLength: 20 }, bio: { type: "string", maxLength: 250 } }, false), responses: standardResponses(true, ["409"]) },
  { versions: ["v1"], path: "/accounts/me/avatar", method: "post", tag: "accounts", summary: "Subir avatar (PNG/JPEG/WebP cuadrado 128–512, ≤5 MB).", auth: true, body: multipartBody({ avatar: { type: "string", format: "binary" } }), responses: standardResponses(true, ["400"]) },
  { versions: ["v1"], path: "/accounts/me/skin", method: "post", tag: "accounts", summary: "Subir skin de Minecraft (PNG ≤1 MB, campo model: classic|slim).", auth: true, body: multipartBody({ skin: { type: "string", format: "binary" }, model: { type: "string", enum: ["classic", "slim", "normal"] } }), responses: standardResponses(true, ["400"]) },
  { versions: ["v1"], path: "/accounts/me/cape", method: "post", tag: "accounts", summary: "Subir capa de Minecraft (PNG ≤1 MB).", auth: true, body: multipartBody({ cape: { type: "string", format: "binary" } }), responses: standardResponses(true, ["400"]) },
];

const components = {
  securitySchemes: {
    BearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
  },
  schemas: {
    OkEnvelope: {
      type: "object",
      properties: {
        success: { type: "boolean", const: true },
        data: { type: "object", additionalProperties: true },
        requestId: { type: "string" },
      },
      required: ["success", "data"],
    },
    FailEnvelope: {
      type: "object",
      properties: {
        success: { type: "boolean", const: false },
        error: {
          type: "object",
          properties: {
            code: { type: "string" },
            message: { type: "string" },
          },
          required: ["code", "message"],
        },
        requestId: { type: "string" },
      },
      required: ["success", "error"],
    },
  },
};

function securityFor(auth: boolean): Array<Record<string, string[]>> | undefined {
  return auth ? [{ BearerAuth: [] }] : undefined;
}

function buildPaths(version?: ApiVersion): Record<string, any> {
  const paths: Record<string, any> = {};
  const versions: ApiVersion[] = version ? [version] : ["v1"];
  for (const v of versions) {
    const prefix = `/${v}`;
    for (const r of routes) {
      if (!r.versions.includes(v)) continue;
      const fullPath = `${prefix}${r.path}`;
      if (!paths[fullPath]) paths[fullPath] = {};
      const entry: Record<string, unknown> = {
        tags: [r.tag],
        summary: r.summary,
        ...(r.description ? { description: r.description } : {}),
        ...(r.operationId ? { operationId: `${v}_${r.operationId}` } : {}),
        ...(r.params ? { parameters: r.params.map((p) => ({ ...p })) } : {}),
        ...(r.body ? { requestBody: r.body } : {}),
        responses: r.responses ?? standardResponses(r.auth),
      };
      const sec = securityFor(r.auth);
      if (sec) entry.security = sec;
      paths[fullPath][r.method] = entry;
    }
  }
  return paths;
}

export function buildOpenApi(version?: ApiVersion): Record<string, unknown> {
  const allVersions: ApiVersion[] = version ? [version] : ["v1"];
  return {
    openapi: "3.1.0",
    info: {
      title: "StepLauncher API",
      version: version ?? "v1",
      description:
        "API de cuenta del jugador para StepLauncher. Los endpoints públicos cuelgan de /v1. Detalle por dominio en docs/api/v1/.",
      contact: { name: "StepLauncher" },
    },
    servers: allVersions.map((v) => ({ url: `/${v}`, description: `API ${v}` })),
    paths: buildPaths(version),
    components,
    tags: [
      { name: "health" }, { name: "auth" }, { name: "accounts" },
    ],
  };
}
