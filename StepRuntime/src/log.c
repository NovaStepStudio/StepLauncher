#define _POSIX_C_SOURCE 200809L

#include <stdarg.h>
#include <stdio.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#include "log.h"

static FILE *g_log_file = NULL;

const char *sr_log_level_name(SrLogLevel level)
{
    switch (level) {
        case SR_LOG_DEBUG: return "DEBUG";
        case SR_LOG_INFO:  return "INFO ";
        case SR_LOG_WARN:  return "WARN ";
        case SR_LOG_ERROR: return "ERROR";
        default:           return "?????";
    }
}

int sr_log_init(const char *path)
{
    if (path == NULL || path[0] == '\0') return 0;
    g_log_file = fopen(path, "a");
    if (g_log_file == NULL) return -1;
    setvbuf(g_log_file, NULL, _IOLBF, 0);
    return 0;
}

void sr_log_close(void)
{
    if (g_log_file != NULL) {
        fflush(g_log_file);
        fclose(g_log_file);
        g_log_file = NULL;
    }
}

static void write_line(FILE *out, const char *stamp, SrLogLevel level,
                       const char *module, const char *message)
{
    fprintf(out, "%s [%s] [%s] pid=%ld %s\n", stamp,
            sr_log_level_name(level), module, (long)getpid(), message);
}

void sr_log(SrLogLevel level, const char *module, const char *fmt, ...)
{
    char stamp[48];
    char message[2048];
    struct timespec ts;
    struct tm utc;
    va_list ap;
    int millis;

    clock_gettime(CLOCK_REALTIME, &ts);
    gmtime_r(&ts.tv_sec, &utc);
    millis = (int)(ts.tv_nsec / 1000000);
    if (millis < 0) millis = 0;
    if (millis > 999) millis = 999;
    snprintf(stamp, sizeof(stamp), "%04d-%02d-%02dT%02d:%02d:%02d.%03dZ",
             utc.tm_year + 1900, utc.tm_mon + 1, utc.tm_mday,
             utc.tm_hour, utc.tm_min, utc.tm_sec, millis);

    va_start(ap, fmt);
    vsnprintf(message, sizeof(message), fmt, ap);
    va_end(ap);

    /* stderr alimenta el log en vivo del launcher; el archivo es el rastro
     * persistente del motor. Ambos llevan exactamente la misma línea. */
    write_line(stderr, stamp, level, module, message);
    if (g_log_file != NULL) write_line(g_log_file, stamp, level, module, message);
}
