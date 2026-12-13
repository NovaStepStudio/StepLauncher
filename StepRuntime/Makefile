# StepRuntime — compilación del runtime en C.
# Ejecutar siempre desde esta carpeta: make [all|run|clean]

CC       ?= cc
CFLAGS   ?= -std=c17 -Wall -Wextra -Wpedantic
CPPFLAGS += -Iinclude
LDFLAGS  ?=

CORE := build/stepruntime-core
CLI  := build/stepruntime
SRCS := $(wildcard src/*.c)
OBJS := $(SRCS:src/%.c=build/%.o)
GRAPHICS_OBJ := build/graphics.o
LOG_OBJ      := build/log.o

.PHONY: all run clean verify-jars

all: $(CORE) $(CLI)

$(CORE): $(OBJS)
	@mkdir -p $(dir $@)
	$(CC) $(CFLAGS) $(OBJS) -o $@ $(LDFLAGS)

$(CLI): tools/stepruntime.c $(GRAPHICS_OBJ) $(LOG_OBJ)
	@mkdir -p $(dir $@)
	$(CC) $(CFLAGS) $(CPPFLAGS) $< $(GRAPHICS_OBJ) $(LOG_OBJ) -o $@ $(LDFLAGS)

$(GRAPHICS_OBJ): src/graphics.c include/graphics.h
	@mkdir -p $(dir $@)
	$(CC) $(CFLAGS) $(CPPFLAGS) -c $< -o $@

$(LOG_OBJ): src/log.c include/log.h
	@mkdir -p $(dir $@)
	$(CC) $(CFLAGS) $(CPPFLAGS) -c $< -o $@

build/%.o: src/%.c
	@mkdir -p $(dir $@)
	$(CC) $(CFLAGS) $(CPPFLAGS) -c $< -o $@

run: $(CORE)
	./$(CORE)

verify-jars:
	cd runtime/lwjgl && sha256sum -c SHA256SUMS

clean:
	rm -rf build
