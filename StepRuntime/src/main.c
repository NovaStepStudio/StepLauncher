#include <stdio.h>

#include "stepruntime.h"

int main(int argc, char **argv)
{
    (void)argc;
    (void)argv;

    printf("%s %s — entorno inicializado\n", SR_NAME, SR_VERSION);
    return 0;
}
