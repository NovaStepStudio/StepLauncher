/*
 * StepRuntime — ejecutable de integración (SOLO ANDROID).
 *
 * Contrato con el launcher: recibe la línea de comandos de Java ya construida,
 * comprueba los JAR de LWJGL tomados de Pojav, los añade al classpath y
 * sustituye este proceso por el JVM mediante execv(). Así el PID que observa
 * el launcher es el del propio Java y KillTree sigue funcionando sin cambios.
 */

#define _POSIX_C_SOURCE 200809L

#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#include "graphics.h"
#include "log.h"

#define SR_VERSION "0.3.0"
#define MAX_ARGS 512
#define MAX_LINE 512

static const char *SR_JARS[] = {
    "jsr305.jar",
    "lwjgl-freetype.jar",
    "lwjgl-glfw.jar",
    "lwjgl-jemalloc.jar",
    "lwjgl-lwjglx.jar",
    "lwjgl-nanovg.jar",
    "lwjgl-openal.jar",
    "lwjgl-opengl.jar",
    "lwjgl-stb.jar",
    "lwjgl-tinyfd.jar",
    "lwjgl.jar"
};
#define SR_JARS_COUNT (sizeof(SR_JARS) / sizeof(SR_JARS[0]))

/* ------------------------------------------------------------------ */
/* SHA-256 (implementación propia, sin dependencias externas)          */
/* ------------------------------------------------------------------ */

static const uint32_t K[64] = {
    0x428a2f98u, 0x71374491u, 0xb5c0fbcfu, 0xe9b5dba5u,
    0x3956c25bu, 0x59f111f1u, 0x923f82a4u, 0xab1c5ed5u,
    0xd807aa98u, 0x12835b01u, 0x243185beu, 0x550c7dc3u,
    0x72be5d74u, 0x80deb1feu, 0x9bdc06a7u, 0xc19bf174u,
    0xe49b69c1u, 0xefbe4786u, 0x0fc19dc6u, 0x240ca1ccu,
    0x2de92c6fu, 0x4a7484aau, 0x5cb0a9dcu, 0x76f988dau,
    0x983e5152u, 0xa831c66du, 0xb00327c8u, 0xbf597fc7u,
    0xc6e00bf3u, 0xd5a79147u, 0x06ca6351u, 0x14292967u,
    0x27b70a85u, 0x2e1b2138u, 0x4d2c6dfcu, 0x53380d13u,
    0x650a7354u, 0x766a0abbu, 0x81c2c92eu, 0x92722c85u,
    0xa2bfe8a1u, 0xa81a664bu, 0xc24b8b70u, 0xc76c51a3u,
    0xd192e819u, 0xd6990624u, 0xf40e3585u, 0x106aa070u,
    0x19a4c116u, 0x1e376c08u, 0x2748774cu, 0x34b0bcb5u,
    0x391c0cb3u, 0x4ed8aa4au, 0x5b9cca4fu, 0x682e6ff3u,
    0x748f82eeu, 0x78a5636fu, 0x84c87814u, 0x8cc70208u,
    0x90befffau, 0xa4506cebu, 0xbef9a3f7u, 0xc67178f2u
};

typedef struct {
    uint32_t h[8];
    uint64_t bits;
    unsigned char buf[64];
    size_t used;
} Sha256;

static uint32_t ror32(uint32_t x, unsigned n)
{
    return (x >> n) | (x << (32u - n));
}

static void sha256_transform(Sha256 *ctx, const unsigned char *data)
{
    uint32_t w[64];
    uint32_t a, b, c, d, e, f, g, h;
    size_t i;

    for (i = 0; i < 16; i++) {
        w[i] = ((uint32_t)data[i * 4] << 24) |
               ((uint32_t)data[i * 4 + 1] << 16) |
               ((uint32_t)data[i * 4 + 2] << 8) |
               ((uint32_t)data[i * 4 + 3]);
    }
    for (i = 16; i < 64; i++) {
        uint32_t s0 = ror32(w[i - 15], 7) ^ ror32(w[i - 15], 18) ^ (w[i - 15] >> 3);
        uint32_t s1 = ror32(w[i - 2], 17) ^ ror32(w[i - 2], 19) ^ (w[i - 2] >> 10);
        w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }

    a = ctx->h[0]; b = ctx->h[1]; c = ctx->h[2]; d = ctx->h[3];
    e = ctx->h[4]; f = ctx->h[5]; g = ctx->h[6]; h = ctx->h[7];

    for (i = 0; i < 64; i++) {
        uint32_t s1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = h + s1 + ch + K[i] + w[i];
        uint32_t s0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22);
        uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
        uint32_t t2 = s0 + maj;

        h = g; g = f; f = e; e = d + t1;
        d = c; c = b; b = a; a = t1 + t2;
    }

    ctx->h[0] += a; ctx->h[1] += b; ctx->h[2] += c; ctx->h[3] += d;
    ctx->h[4] += e; ctx->h[5] += f; ctx->h[6] += g; ctx->h[7] += h;
}

static void sha256_init(Sha256 *ctx)
{
    ctx->h[0] = 0x6a09e667u; ctx->h[1] = 0xbb67ae85u;
    ctx->h[2] = 0x3c6ef372u; ctx->h[3] = 0xa54ff53au;
    ctx->h[4] = 0x510e527fu; ctx->h[5] = 0x9b05688cu;
    ctx->h[6] = 0x1f83d9abu; ctx->h[7] = 0x5be0cd19u;
    ctx->bits = 0;
    ctx->used = 0;
}

static void sha256_update(Sha256 *ctx, const unsigned char *data, size_t len)
{
    size_t i;
    ctx->bits += (uint64_t)len * 8u;
    for (i = 0; i < len; i++) {
        ctx->buf[ctx->used++] = data[i];
        if (ctx->used == 64) {
            sha256_transform(ctx, ctx->buf);
            ctx->used = 0;
        }
    }
}

static void sha256_final(Sha256 *ctx, unsigned char out[32])
{
    uint64_t bits = ctx->bits;
    size_t i;
    unsigned char lenbuf[8];

    ctx->buf[ctx->used++] = 0x80u;
    if (ctx->used > 56) {
        while (ctx->used < 64) ctx->buf[ctx->used++] = 0;
        sha256_transform(ctx, ctx->buf);
        ctx->used = 0;
    }
    while (ctx->used < 56) ctx->buf[ctx->used++] = 0;
    for (i = 0; i < 8; i++) lenbuf[i] = (unsigned char)(bits >> (56 - 8 * i));
    memcpy(ctx->buf + 56, lenbuf, 8);
    sha256_transform(ctx, ctx->buf);

    for (i = 0; i < 8; i++) {
        out[i * 4]      = (unsigned char)(ctx->h[i] >> 24);
        out[i * 4 + 1]  = (unsigned char)(ctx->h[i] >> 16);
        out[i * 4 + 2]  = (unsigned char)(ctx->h[i] >> 8);
        out[i * 4 + 3]  = (unsigned char)ctx->h[i];
    }
}

static int sha256_file(const char *path, unsigned char out[32])
{
    FILE *f = fopen(path, "rb");
    unsigned char chunk[4096];
    Sha256 ctx;
    size_t n;

    if (f == NULL) return -1;
    sha256_init(&ctx);
    while ((n = fread(chunk, 1, sizeof(chunk), f)) > 0) sha256_update(&ctx, chunk, n);
    if (ferror(f)) {
        fclose(f);
        return -1;
    }
    fclose(f);
    sha256_final(&ctx, out);
    return 0;
}

static void sha256_hex(const unsigned char digest[32], char out[65])
{
    static const char digits[] = "0123456789abcdef";
    size_t i;
    for (i = 0; i < 32; i++) {
        out[i * 2] = digits[digest[i] >> 4];
        out[i * 2 + 1] = digits[digest[i] & 0x0f];
    }
    out[64] = '\0';
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

static char *join_path(const char *dir, const char *name)
{
    size_t n = strlen(dir) + strlen(name) + 2;
    char *out = malloc(n);
    if (out == NULL) return NULL;
    snprintf(out, n, "%s/%s", dir, name);
    return out;
}

static int exists(const char *path)
{
    struct stat st;
    return stat(path, &st) == 0;
}

static char *read_arg_value(int argc, char **argv, int *i, const char *flag)
{
    if (strcmp(argv[*i], flag) != 0) return NULL;
    if (*i + 1 >= argc) {
        fprintf(stderr, "Error: falta el valor de %s\n", flag);
        exit(2);
    }
    return argv[++(*i)];
}

static void usage(void)
{
    fprintf(stderr,
        "Uso (solo Android):\n"
        "  todas aceptan [--log-file RUTA]\n"
        "  stepruntime version\n"
        "  stepruntime probe  [--jars-dir DIR]\n"
        "  stepruntime verify [--jars-dir DIR]\n"
        "  stepruntime launch --java PATH --jars-dir DIR --classpath CP"
        " --main-class CLASS [--jvm-arg ARG]... [--game-arg ARG]..."
        " [--work-dir DIR] [--native-dir DIR] [--cache-dir DIR]"
        " [--renderer auto|gles2|gles3|zink|freedreno|panfrost|virgl]"
        " [--classes-jar JAR] [--force-vsync] [--dry-run] [--skip-verify]\n");
}

/* ------------------------------------------------------------------ */
/* Comandos                                                            */
/* ------------------------------------------------------------------ */

static int cmd_probe(const char *jars_dir)
{
    size_t i;
    int missing = 0;
    sr_log(SR_LOG_INFO, "jars", "sonda de JAR iniciada en %s", jars_dir);
    printf("StepRuntime %s — sonda de JAR (Android)\n", SR_VERSION);
    printf("Directorio: %s\n", jars_dir);
    for (i = 0; i < SR_JARS_COUNT; i++) {
        char *path = join_path(jars_dir, SR_JARS[i]);
        int ok = path != NULL && exists(path);
        printf("  %-24s %s\n", SR_JARS[i], ok ? "OK" : "FALTA");
        sr_log(ok ? SR_LOG_DEBUG : SR_LOG_WARN, "jars",
               "comprobado %s: %s (%s)", SR_JARS[i], ok ? "presente" : "FALTA",
               path != NULL ? path : "sin ruta");
        if (!ok) missing++;
        free(path);
    }
    sr_log(missing == 0 ? SR_LOG_INFO : SR_LOG_ERROR, "jars",
           "sonda terminada: %zu/%zu presentes, %d ausentes",
           SR_JARS_COUNT - (size_t)missing, SR_JARS_COUNT, missing);
    printf("Resultado: %zu/%zu presentes\n", SR_JARS_COUNT - (size_t)missing, SR_JARS_COUNT);
    return missing == 0 ? 0 : 1;
}

static int verify_jars(const char *jars_dir, int silent)
{
    char *sums_path = join_path(jars_dir, "SHA256SUMS");
    FILE *f;
    char line[MAX_LINE];
    int failures = 0, checked = 0;

    if (sums_path == NULL) return -1;
    f = fopen(sums_path, "r");
    if (f == NULL) {
        sr_log(SR_LOG_ERROR, "verify", "no se puede leer el manifiesto %s", sums_path);
        fprintf(stderr, "Error: no se puede leer %s\n", sums_path);
        free(sums_path);
        return -1;
    }
    sr_log(SR_LOG_INFO, "verify", "verificando JAR contra %s", sums_path);

    while (fgets(line, sizeof(line), f) != NULL) {
        char expected[65] = {0};
        char name[MAX_LINE] = {0};
        char hex[65];
        unsigned char digest[32];
        char *path;

        if (sscanf(line, "%64s %511s", expected, name) != 2) continue;
        if (strlen(expected) != 64) continue;
        path = join_path(jars_dir, name);
        if (path == NULL) continue;
        if (sha256_file(path, digest) != 0) {
            fprintf(stderr, "Error: no se puede leer %s\n", path);
            failures++;
        } else {
            sha256_hex(digest, hex);
            if (strcmp(hex, expected) != 0) {
                sr_log(SR_LOG_ERROR, "verify",
                       "hash NO coincide: %s | esperado=%s | obtenido=%s",
                       name, expected, hex);
                fprintf(stderr, "Error: hash no coincide: %s\n", name);
                failures++;
            } else {
                sr_log(SR_LOG_DEBUG, "verify", "hash correcto: %s (%s)", name, hex);
            }
        }
        checked++;
        free(path);
    }
    fclose(f);
    free(sums_path);

    sr_log(failures == 0 ? SR_LOG_INFO : SR_LOG_ERROR, "verify",
           "verificación terminada: %d JAR revisados, %d fallos", checked, failures);
    if (!silent) {
        printf("Verificados %d JAR, fallos %d\n", checked, failures);
    }
    if (checked != (int)SR_JARS_COUNT) {
        fprintf(stderr, "Error: SHA256SUMS no cubre los %zu JAR esperados\n", SR_JARS_COUNT);
        return -1;
    }
    return failures == 0 ? 0 : -1;
}

static int cmd_launch(int argc, char **argv, int start)
{
    const char *java = NULL, *jars_dir = NULL, *classpath = NULL;
    const char *main_class = NULL, *work_dir = NULL, *native_dir = NULL;
    const char *cache_dir = NULL, *renderer_name = "auto", *classes_jar = NULL;
    const char *jvm[MAX_ARGS], *game[MAX_ARGS];
    size_t njvm = 0, ngame = 0;
    int skip_verify = 0, dry_run = 0, force_vsync = 0;
    int i;
    size_t k;
    char **final_argv;
    size_t nfinal = 0;
    char *merged_cp = NULL;
    int result;

    for (i = start; i < argc; i++) {
        const char *v;
        if ((v = read_arg_value(argc, argv, &i, "--java")) != NULL) java = v;
        else if ((v = read_arg_value(argc, argv, &i, "--jars-dir")) != NULL) jars_dir = v;
        else if ((v = read_arg_value(argc, argv, &i, "--classpath")) != NULL) classpath = v;
        else if ((v = read_arg_value(argc, argv, &i, "--main-class")) != NULL) main_class = v;
        else if ((v = read_arg_value(argc, argv, &i, "--work-dir")) != NULL) work_dir = v;
        else if ((v = read_arg_value(argc, argv, &i, "--native-dir")) != NULL) native_dir = v;
        else if ((v = read_arg_value(argc, argv, &i, "--cache-dir")) != NULL) cache_dir = v;
        else if ((v = read_arg_value(argc, argv, &i, "--renderer")) != NULL) renderer_name = v;
        else if ((v = read_arg_value(argc, argv, &i, "--classes-jar")) != NULL) classes_jar = v;
        else if ((v = read_arg_value(argc, argv, &i, "--log-file")) != NULL) {
            /* El log ya se abrió en main(); se acepta aquí para no rechazarlo. */
            (void)v;
        }
        else if ((v = read_arg_value(argc, argv, &i, "--jvm-arg")) != NULL) {
            if (njvm >= MAX_ARGS) { fprintf(stderr, "Error: demasiados --jvm-arg\n"); return 2; }
            jvm[njvm++] = v;
        } else if ((v = read_arg_value(argc, argv, &i, "--game-arg")) != NULL) {
            if (ngame >= MAX_ARGS) { fprintf(stderr, "Error: demasiados --game-arg\n"); return 2; }
            game[ngame++] = v;
        } else if (strcmp(argv[i], "--skip-verify") == 0) skip_verify = 1;
        else if (strcmp(argv[i], "--force-vsync") == 0) force_vsync = 1;
        else if (strcmp(argv[i], "--dry-run") == 0) dry_run = 1;
        else {
            sr_log(SR_LOG_ERROR, "launch", "argumento desconocido: %s", argv[i]);
            fprintf(stderr, "Error: argumento desconocido: %s\n", argv[i]);
            usage();
            return 2;
        }
    }

    sr_log(SR_LOG_INFO, "launch",
           "orden recibida: java=%s main=%s jvm_args=%zu game_args=%zu renderer=%s",
           java != NULL ? java : "(nulo)", main_class != NULL ? main_class : "(nulo)",
           njvm, ngame, renderer_name);
    for (k = 0; k < njvm; k++) sr_log(SR_LOG_DEBUG, "launch", "jvm_arg[%zu]=%s", k, jvm[k]);
    for (k = 0; k < ngame; k++) sr_log(SR_LOG_DEBUG, "launch", "game_arg[%zu]=%s", k, game[k]);
    sr_log(SR_LOG_DEBUG, "launch",
           "opciones: jars_dir=%s work_dir=%s native_dir=%s cache_dir=%s "
           "classes_jar=%s dry_run=%d skip_verify=%d force_vsync=%d",
           jars_dir != NULL ? jars_dir : "(nulo)",
           work_dir != NULL ? work_dir : "(nulo)",
           native_dir != NULL ? native_dir : "(nulo)",
           cache_dir != NULL ? cache_dir : "(nulo)",
           classes_jar != NULL ? classes_jar : "(nulo)",
           dry_run, skip_verify, force_vsync);

    if (java == NULL || jars_dir == NULL || classpath == NULL || main_class == NULL) {
        sr_log(SR_LOG_ERROR, "launch", "faltan argumentos obligatorios (java/jars_dir/classpath/main_class)");
        fprintf(stderr, "Error: --java, --jars-dir, --classpath y --main-class son obligatorios\n");
        usage();
        return 2;
    }
    if (access(java, X_OK) != 0) {
        if (dry_run) {
            sr_log(SR_LOG_WARN, "launch", "Java no es ejecutable (solo aviso en dry-run): %s", java);
        } else {
            sr_log(SR_LOG_ERROR, "launch", "Java no es ejecutable: %s", java);
            fprintf(stderr, "Error: Java no es ejecutable: %s\n", java);
            return 3;
        }
    } else {
        sr_log(SR_LOG_DEBUG, "launch", "validación de Java correcta: %s", java);
    }
    if (classpath[0] == '\0' || main_class[0] == '\0') {
        fprintf(stderr, "Error: el classpath o la clase principal están vacíos\n");
        return 2;
    }
    if (cmd_probe(jars_dir) != 0) {
        fprintf(stderr, "Error: faltan JAR de LWJGL en %s\n", jars_dir);
        return 3;
    }
    if (!skip_verify && verify_jars(jars_dir, 1) != 0) {
        fprintf(stderr, "Error: verificación de JAR fallida; usa --skip-verify solo en desarrollo\n");
        return 4;
    }

    /* Classpath: el del launcher + los JAR de Pojav. */
    {
        size_t total = strlen(classpath) + 1;
        if (classes_jar != NULL) total += strlen(classes_jar) + 1;
        for (k = 0; k < SR_JARS_COUNT; k++) {
            total += strlen(jars_dir) + strlen(SR_JARS[k]) + 2;
        }
        merged_cp = malloc(total);
        if (merged_cp == NULL) { fprintf(stderr, "Error: sin memoria\n"); return 5; }
        merged_cp[0] = '\0';
        /* Las clases parcheadas y los JAR de Pojav van DELANTE del classpath
         * del launcher: lwjglx debe poder sustituir el LWJGL 2.9.1 que pide
         * Minecraft 1.7.10 y el GLFW parcheado debe ganar al de Mojang. */
        if (classes_jar != NULL) {
            strcat(merged_cp, classes_jar);
        }
        for (k = 0; k < SR_JARS_COUNT; k++) {
            if (merged_cp[0] != '\0') strcat(merged_cp, ":");
            strcat(merged_cp, jars_dir);
            strcat(merged_cp, "/");
            strcat(merged_cp, SR_JARS[k]);
        }
        if (merged_cp[0] != '\0') strcat(merged_cp, ":");
        strcat(merged_cp, classpath);
    }
    sr_log(SR_LOG_INFO, "launch", "classpath ampliado con %zu JAR de Pojav%s",
           SR_JARS_COUNT, classes_jar != NULL ? " y clases GLFW parcheadas" : "");
    sr_log(SR_LOG_DEBUG, "launch", "classpath_final=%s", merged_cp);

    /* argv final: java + jvm args (con -cp substituido) + main + game args. */
    final_argv = calloc(njvm + ngame + 8, sizeof(char *));
    if (final_argv == NULL) { fprintf(stderr, "Error: sin memoria\n"); free(merged_cp); return 5; }
    final_argv[nfinal++] = (char *)java;
    for (k = 0; k < njvm; k++) {
        if (strcmp(jvm[k], "-cp") == 0 || strcmp(jvm[k], "-classpath") == 0) {
            final_argv[nfinal++] = (char *)jvm[k];
            final_argv[nfinal++] = merged_cp;
            k++; /* se consume el classpath original */
        } else if (native_dir != NULL && strncmp(jvm[k], "-Djava.library.path=", 20) == 0) {
            /* Los natives Android (GL4ES/Zink/OpenAL) deben estar en esta ruta. */
            size_t len = strlen(jvm[k]) + strlen(native_dir) + 2;
            char *extended = malloc(len);
            if (extended == NULL) { fprintf(stderr, "Error: sin memoria\n"); return 5; }
            snprintf(extended, len, "%s:%s", jvm[k], native_dir);
            sr_log(SR_LOG_DEBUG, "launch", "java.library.path ampliado con %s", native_dir);
            final_argv[nfinal++] = extended;
        } else {
            final_argv[nfinal++] = (char *)jvm[k];
        }
    }
    final_argv[nfinal++] = (char *)main_class;
    for (k = 0; k < ngame; k++) final_argv[nfinal++] = (char *)game[k];
    final_argv[nfinal] = NULL;
    sr_log(SR_LOG_INFO, "launch", "argv final construido: %zu elementos", nfinal);
    for (k = 0; k < nfinal; k++) sr_log(SR_LOG_DEBUG, "launch", "argv[%zu]=%s", k, final_argv[k]);

    /* Aquí está el trabajo gráfico: elegir traductor OpenGL -> Android y
     * limpiar las variables de Mesa/NVIDIA que StepLauncher fija en escritorio. */
    sr_log(SR_LOG_INFO, "graphics", "aplicando perfil %s (native=%s cache=%s vsync=%d)",
           sr_renderer_name(sr_renderer_from_name(renderer_name)),
           native_dir != NULL ? native_dir : "(nulo)",
           cache_dir != NULL ? cache_dir : "(nulo)", force_vsync);
    sr_graphics_apply(sr_renderer_from_name(renderer_name), native_dir,
                      cache_dir, force_vsync);

    if (dry_run) {
        size_t a;
        printf("StepRuntime dry-run — comando final:\n");
        for (a = 0; a < nfinal; a++) printf("  [%zu] %s\n", a, final_argv[a]);
        printf("StepRuntime dry-run — entorno gráfico:\n");
        sr_graphics_print(sr_renderer_from_name(renderer_name), native_dir,
                          cache_dir, force_vsync);
        if (work_dir != NULL) printf("  directorio de trabajo: %s\n", work_dir);
        return 0;
    }

    if (work_dir != NULL) {
        sr_log(SR_LOG_DEBUG, "launch", "directorio de trabajo: %s", work_dir);
        if (chdir(work_dir) != 0) {
            sr_log(SR_LOG_ERROR, "launch", "no se puede entrar en %s: %s", work_dir, strerror(errno));
            fprintf(stderr, "Error: no se puede entrar en %s: %s\n", work_dir, strerror(errno));
            return 5;
        }
    }

    /* Reemplaza este proceso: el PID del launcher pasa a ser el de Java. */
    sr_log(SR_LOG_INFO, "launch", "ejecutando JVM: %s (el PID del launcher pasa a ser el de Java)", java);
    sr_log_close();
    execv(java, final_argv);
    sr_log(SR_LOG_ERROR, "launch", "execv falló: %s: %s", java, strerror(errno));
    fprintf(stderr, "Error: no se puede ejecutar %s: %s\n", java, strerror(errno));
    result = 127;

    free(final_argv);
    free(merged_cp);
    return result;
}

static int finish(int code)
{
    sr_log(SR_LOG_INFO, "main", "StepRuntime termina con código %d", code);
    sr_log_close();
    return code;
}

int main(int argc, char **argv)
{
    const char *jars_dir = getenv("STEPRUNTIME_JARS_DIR");
    const char *log_path = NULL;
    int i;

    if (jars_dir == NULL) jars_dir = "runtime/lwjgl";

    /* El log se abre antes de cualquier otra acción: queremos el rastro
     * completo del arranque, incluidos los errores de argumentos. */
    for (i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--log-file") == 0 && i + 1 < argc) {
            log_path = argv[++i];
        }
    }
    if (sr_log_init(log_path) != 0) {
        fprintf(stderr, "Aviso: no se pudo abrir el archivo de log %s\n", log_path);
    }
    sr_log(SR_LOG_INFO, "main", "StepRuntime %s arrancado (solo Android)", SR_VERSION);
    for (i = 0; i < argc; i++) sr_log(SR_LOG_DEBUG, "main", "argv[%d]=%s", i, argv[i]);

    if (argc < 2) { usage(); return finish(2); }

    if (strcmp(argv[1], "version") == 0) {
        printf("StepRuntime %s (android-only)\n", SR_VERSION);
        return finish(0);
    }
    if (strcmp(argv[1], "probe") == 0 || strcmp(argv[1], "verify") == 0) {
        for (i = 2; i < argc; i++) {
            const char *v = read_arg_value(argc, argv, &i, "--jars-dir");
            if (v != NULL) jars_dir = v;
            else if (read_arg_value(argc, argv, &i, "--log-file") != NULL) {
                /* ya se procesó en el bucle inicial */
            } else {
                usage();
                return finish(2);
            }
        }
        if (strcmp(argv[1], "probe") == 0) {
            int result = cmd_probe(jars_dir);
            return finish(result);
        }
        return finish(verify_jars(jars_dir, 0) == 0 ? 0 : 1);
    }
    if (strcmp(argv[1], "launch") == 0) {
        int result = cmd_launch(argc, argv, 2);
        /* Si cmd_launch volvió fue dry-run o error: el log se cierra aquí.
         * En un arranque real el proceso ya fue reemplazado por execv(). */
        return finish(result);
    }

    sr_log(SR_LOG_ERROR, "main", "comando desconocido: %s", argv[1]);
    fprintf(stderr, "Error: comando desconocido: %s\n", argv[1]);
    usage();
    return finish(2);
}
