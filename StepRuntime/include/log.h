#ifndef SR_LOG_H
#define SR_LOG_H

/* Registro interno de StepRuntime. No es el log del juego: documenta lo que
 * hace el propio motor antes de ceder el proceso a la JVM. */

typedef enum {
    SR_LOG_DEBUG = 0,
    SR_LOG_INFO,
    SR_LOG_WARN,
    SR_LOG_ERROR
} SrLogLevel;

/* Abre (en modo añadir) el archivo de log indicado. Si es NULL, solo stderr. */
int sr_log_init(const char *path);
void sr_log_close(void);

void sr_log(SrLogLevel level, const char *module, const char *fmt, ...);
const char *sr_log_level_name(SrLogLevel level);

#endif /* SR_LOG_H */
