// Genera el token compartido entre Yggdrasil y la API (`SERVICE_TOKEN_API`,
// STA) y lo deja listo para los `.dev.vars` locales y para producción.
// Es el mismo patrón que `scripts/generar-claves.js`, pero para un secreto
// simétrico: un hex de 32 bytes (64 caracteres) con `randomBytes`.
//
// Uso (dentro de `yggdrasil/`, con Bun):
//   bun run gen:token-api                    # genera en `.keys/` (no pisa sin --force)
//   bun run gen:token-api -- --force         # regenera aunque ya exista
//   bun run gen:token-api -- --write-dev-vars # además escribe api/.dev.vars y yggdrasil/.dev.vars
//
// Lo que genera (todo queda en `.keys/`, gitignored, nunca se commitea):
//   SERVICE_TOKEN_API.secret.txt   # valor solo en UNA línea, listo para `wrangler secret put`
//   SERVICE_TOKEN_API.devvars.txt  # `SERVICE_TOKEN_API="..."` en UNA línea, para `.dev.vars`
//
// El token NO se imprime por consola: solo rutas y huella SHA-256.
//
// OJO: el MISMO token tiene que estar en los DOS Workers (api y yggdrasil).
// Sin él, el puente queda apagado y Yggdrasil cae al acceso directo a
// Supabase en silencio (el login sigue, pero la actividad/presencia del
// launcher nunca llega a la API). Ver ADR-020/021 en `api/docs/`.

import { randomBytes, createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Raíces: este script vive en `yggdrasil/scripts/`; el monorepo es su abuelo.
const DIR_YGG = dirname(dirname(fileURLToPath(import.meta.url)));
const DIR_RAIZ = dirname(DIR_YGG);
const DIR_API = join(DIR_RAIZ, "api");
const NOMBRE = "SERVICE_TOKEN_API";

function ayuda() {
  console.log(`Generador del token compartido ${NOMBRE} (puente API <-> Yggdrasil).
Uso: bun run gen:token-api [--opciones]

Opciones:
  --out-dir <carpeta>     Destino de los .txt (defecto: .keys, gitignored)
  --force                 Regenera aunque ya exista el archivo (hay que
                          volver a ponerlo en AMBOS Workers)
  --write-dev-vars        Escribe el token en api/.dev.vars y en
                          yggdrasil/.dev.vars (mismo valor en los dos)
  --help                  Muestra esta ayuda

Después de generar:
  1. Local:  bun run gen:token-api -- --force --write-dev-vars
             (o pega SERVICE_TOKEN_API.devvars.txt en cada .dev.vars)
  2. Producción (en CADA Worker, el mismo valor):
       cd api        && printf %s "$(cat ../yggdrasil/.keys/SERVICE_TOKEN_API.secret.txt)" | bunx wrangler secret put SERVICE_TOKEN_API
       cd yggdrasil  && printf %s "$(cat .keys/SERVICE_TOKEN_API.secret.txt)" | bunx wrangler secret put SERVICE_TOKEN_API
  3. Borra .keys/ cuando ya no lo necesites.`);
}

function leerArgs(argv) {
  const o = { outDir: ".keys", force: false, writeDevVars: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--force") o.force = true;
    else if (a === "--write-dev-vars") o.writeDevVars = true;
    else if (a === "--out-dir") o.outDir = argv[++i] ?? o.outDir;
    else {
      console.error(`Opción desconocida: ${a}\n`);
      ayuda();
      process.exit(2);
    }
  }
  return o;
}

/**
 * Inserta o reemplaza `SERVICE_TOKEN_API` en el contenido de un `.dev.vars`
 * y borra la línea del nombre viejo (`STEP_API_SERVICE_TOKEN`) si quedaba.
 */
function ponerEnDevVars(contenido, valor) {
  const sinViejo = contenido.replace(/^STEP_API_SERVICE_TOKEN=.*\n?/gm, "");
  const linea = `${NOMBRE}="${valor}"`;
  const re = new RegExp(`^${NOMBRE}=.*$`, "m");
  if (re.test(sinViejo)) return sinViejo.replace(re, linea);
  const base = sinViejo.endsWith("\n") || sinViejo === "" ? sinViejo : sinViejo + "\n";
  return base + linea + "\n";
}

/** Escribe `SERVICE_TOKEN_API` en `.dev.vars` de un subproyecto (crea desde el ejemplo si falta). */
function escribirEnProyecto(dirProyecto, valor) {
  const rutaEjemplo = join(dirProyecto, ".dev.vars.example");
  const rutaLocal = join(dirProyecto, ".dev.vars");
  let base = "";
  if (existsSync(rutaLocal)) base = readFileSync(rutaLocal, "utf8");
  else if (existsSync(rutaEjemplo)) base = readFileSync(rutaEjemplo, "utf8");
  writeFileSync(rutaLocal, ponerEnDevVars(base, valor), "utf8");
  return rutaLocal;
}

function main() {
  const args = leerArgs(process.argv.slice(2));
  if (args.help) {
    ayuda();
    return;
  }

  const destino = resolve(DIR_YGG, args.outDir);
  const rutaSecreto = join(destino, `${NOMBRE}.secret.txt`);
  const rutaDevVars = join(destino, `${NOMBRE}.devvars.txt`);

  if (!args.force && existsSync(rutaSecreto)) {
    console.error(
      `Ya hay un token en ${rutaSecreto}. Usa --force para regenerar (ojo: hay que volver a ponerlo en AMBOS Workers de producción o el puente se corta).`,
    );
    process.exit(1);
  }

  // 32 bytes aleatorios en hex: 64 caracteres, una sola línea.
  const valor = randomBytes(32).toString("hex");

  mkdirSync(destino, { recursive: true });
  writeFileSync(rutaSecreto, valor, "utf8");
  writeFileSync(rutaDevVars, `${NOMBRE}="${valor}"\n`, "utf8");
  try {
    chmodSync(rutaSecreto, 0o600);
  } catch {
    // Sin chmod POSIX (Windows): el resguardo real es el .gitignore.
  }

  const escritas = [];
  if (args.writeDevVars) {
    // El mismo valor en los dos .dev.vars: así el puente local funciona.
    escritas.push(escribirEnProyecto(DIR_API, valor));
    escritas.push(escribirEnProyecto(DIR_YGG, valor));
  }

  const huella = createHash("sha256").update(valor).digest("hex");
  console.log(`Token ${NOMBRE} generado (no se muestra por seguridad):
  secreto : ${rutaSecreto} (valor solo, para wrangler secret put en AMBOS Workers)
  devvars : ${rutaDevVars} (línea lista para .dev.vars)
  huella SHA-256 del valor: ${huella}
${escritas.length ? `  .dev.vars actualizados:\n${escritas.map((r) => `    ${r}`).join("\n")}\n` : ""}
Siguientes pasos:
  1. Producción (el MISMO valor en los dos Workers):
       cd api        && printf %s "$(cat ../yggdrasil/.keys/SERVICE_TOKEN_API.secret.txt)" | bunx wrangler secret put SERVICE_TOKEN_API
       cd yggdrasil  && printf %s "$(cat .keys/SERVICE_TOKEN_API.secret.txt)" | bunx wrangler secret put SERVICE_TOKEN_API
  2. Verifica el puente: POST /v1/service/accounts/activity con un UUID
     ficticio debe dar 404 not_found (no 401): token aceptado.
  3. Cuando termines, borra la carpeta ${args.outDir}.`);
}

main();
