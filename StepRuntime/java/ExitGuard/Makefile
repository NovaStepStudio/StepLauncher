# Genera exit-guard.jar, que viaja embebido en el APK y se carga en el
# bootclasspath de la JVM de Minecraft (ver launcher/internal/Game/Process).
#
# Uso:
#   make            compila y deja el JAR en la carpeta de assets del launcher
#   make clean      borra los artefactos intermedios
#
# El JAR se compila con --release 8 para que cargue tanto en el JRE 17 de
# Pojav como en un OpenJDK 8.

JAVA_HOME ?= /usr/lib/jvm/jdk-21.0.13-adoptium
JAVAC := $(JAVA_HOME)/bin/javac
JAR := $(JAVA_HOME)/bin/jar

OUT := build
CLASSES := $(OUT)/classes
DEST := ../../../launcher/internal/App/Services/stepruntime_assets/classes/exit-guard.jar
SOURCE := src/steplauncher/runtime/ExitGuard.java

.PHONY: all clean

all: $(DEST)

$(DEST): $(SOURCE)
	mkdir -p $(CLASSES)
	$(JAVAC) --release 8 -d $(CLASSES) $(SOURCE)
	mkdir -p $(dir $(DEST))
	$(JAR) cf $(DEST) -C $(CLASSES) steplauncher/runtime/ExitGuard.class

clean:
	rm -rf $(OUT)
