package history

import (
	"regexp"
	"strings"
)

// CrashAnalysis explica qué pasó DE VERDAD con el juego.
//
// El motivo y la categoría que calculaba el launcher (por código de salida y
// por una lista de patrones) se quedan en "error genérico" cuando el juego
// muere por algo que no está en esa lista: un mod que no compila, un mixin
// roto, una versión de Java inadequate… El usuario se queda sin saber qué
// hacer. Aquí se lee el reporte de crash de verdad y se saca la excepción,
// el culpable y un consejo accionable.
type CrashAnalysis struct {
	// Title es el titular corto ("Un mod no compiló").
	Title string `json:"title"`
	// Summary es la frase con el detalle importante.
	Summary string `json:"summary"`
	// Exception es la clase de la excepción ("java.lang.Error").
	Exception string `json:"exception,omitempty"`
	// Message es el mensaje de la excepción.
	Message string `json:"message,omitempty"`
	// Culprit es la clase sospechosa (normalmente de un mod).
	Culprit string `json:"culprit,omitempty"`
	// Advice son los pasos concretos que puede seguir el usuario.
	Advice []string `json:"advice,omitempty"`
	// Stack son las primeras líneas del stack trace.
	Stack []string `json:"stack,omitempty"`
	// Confidence: "alta", "media" o "baja".
	Confidence string `json:"confidence,omitempty"`
	// ExitCode es el código con el que murió el juego.
	ExitCode int `json:"exitCode"`
	// Found indica si se encontró una causa concreta.
	Found bool `json:"found"`
}

// exceptionLine recognizes the header of an exception: "java.lang.Error: message".
var exceptionLine = regexp.MustCompile(`^([a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)*(?:Exception|Error|Throwable))(?::\s*(.*))?$`)

// stackFrame recognizes a stack trace line: "at com.foo.Bar.baz(Bar.java:12)".
var stackFrame = regexp.MustCompile(`^\s*at\s+([\w$.]+)\.([\w$<>]+)\(([^)]*)\)`)

// causeLine recognizes "Caused by: ...".
var causeLine = regexp.MustCompile(`^\s*Caused by:\s*(.+)$`)

// signature is a known failure mode with its explanation and advice.
type signature struct {
	// matchers are the texts that identify the failure (case-insensitive).
	matchers []string
	// title is the short headline.
	title string
	// summary explains it in one sentence.
	summary string
	// advice is the list of steps to solve it.
	advice []string
	// confidence of the identification.
	confidence string
}

// knownSignatures are the failure modes worth explaining to the user, in
// priority order: the first match wins.
var knownSignatures = []signature{
	{
		matchers: []string{"unresolved compilation problem"},
		title:    "Un mod no compiló",
		summary:  "Un mod del juego tiene código roto o incompatible con esta versión de Minecraft.",
		advice: []string{
			"Quita el mod señalado y prueba a jugar otra vez.",
			"Si es un mod muy nuevo, mira si hay una versión para tu Minecraft.",
			"Si no es nuevo, suele arreglarse borrando su carpeta de configuración (la de la instancia).",
		},
		confidence: "alta",
	},
	{
		matchers: []string{"mixinapplyerror", "mixin apply failed", "mixin configuration"},
		title:    "Un mixin no se aplicó",
		summary:  "Un mod inyecta código dentro del juego y su mixin no encaja con esta versión.",
		advice: []string{
			"Quita el mod del mixin (suele ser el indicado en el error).",
			"Comprueba que el mod soporte tu versión de Minecraft.",
			"Prueba con otra versión del mod o con Fabric/Forge actualizados.",
		},
		confidence: "alta",
	},
	{
		matchers: []string{"modloadingexception", "loadingexception", "failed to load", "could not load", "error while loading"},
		title:    "Un mod no se pudo cargar",
		summary:  "Un mod no arrancó: le falta una dependencia o no es compatible con esta versión.",
		advice: []string{
			"Lee el nombre del mod en el error: es el que falla.",
			"Comprueba que estén instaladas todas sus dependencias.",
			"Verifica que el mod soporte tu versión de Minecraft y tu modloader.",
		},
		confidence: "alta",
	},
	{
		matchers: []string{"nosuchmethoderror", "nosuchfielderror", "noclassdeffounderror", "incompatibleclasschangeerror", "nosuchmethodexception"},
		title:    "Las versiones de los mods no encajan",
		summary:  "Dos mods (o un mod y el juego) esperan versiones distintas de la misma clase.",
		advice: []string{
			"Actualiza o baja la versión de los mods implicados.",
			"Prueba con el pack de mods recommended para tu versión de Minecraft.",
			"Quita el último mod que instalaste: suele ser el culpable.",
		},
		confidence: "alta",
	},
	{
		matchers: []string{"unsupportedclassversionerror", "class file version"},
		title:    "La versión de Java no sirve",
		summary:  "El juego (o un mod) necesita una versión de Java que la actual no soporta.",
		advice: []string{
			"Usa el Java oficial de Mojang en Ajustes > Juego > Java.",
			"Las versiones nuevas de Minecraft necesitan Java 17 o superior.",
		},
		confidence: "alta",
	},
	{
		matchers: []string{"outofmemoryerror", "java heap space", "gc overhead limit exceeded", "metaspace"},
		title:    "La memoria se quedó corta",
		summary:  "El juego se quedó sin memoria y la JVM lo mató.",
		advice: []string{
			"Sube la memoria del juego en Ajustes > Juego (o en la instancia).",
			"Cierra otros programas pesados antes de jugar.",
			"Si usas 2 GB o menos, prueba con 4 GB.",
		},
		confidence: "alta",
	},
	{
		matchers: []string{"could not find or load main class", "could not find main class"},
		title:    "El juego ni siquiera arrancó",
		summary:  "La JVM no encontró la clase principal: la instalación de la versión está incompleta o dañada.",
		advice: []string{
			"Verifica la versión desde el panel de Descargas (repara los archivos).",
			"Vuelve a instalar la versión de Minecraft desde cero.",
		},
		confidence: "alta",
	},
	{
		matchers: []string{"accessviolation", "sigsegv", "problematic frame", "internal error"},
		title:    "La JVM se cayó",
		summary:  "El proceso de Java terminó con un fallo interno (no es del juego en sí).",
		advice: []string{
			"Prueba con el Java oficial de Mojang.",
			"Desactiva la aceleración por hardware en Ajustes > Juego.",
			"Si usas mods, quítalos uno a uno hasta dar con el culpable.",
		},
		confidence: "media",
	},
	{
		matchers: []string{"stackoverflowerror"},
		title:    "Desbordamiento de pila",
		summary:  "El juego (o un mod) llamó a sí mismo sin parar y se agotó la pila.",
		advice: []string{
			"Quita el último mod instalado: lo más común es un bucle en un mod.",
		},
		confidence: "media",
	},
	{
		matchers: []string{"exit code 1", "exiting with error code"},
		title:    "El juego se cerró con error",
		summary:  "Minecraft terminó con un error sin dejar un reporte de crash detallado.",
		advice: []string{
			"Mira las últimas líneas del registro: ahí está el motivo.",
			"Prueba a jugar sin mods para saber si el culpable es uno de ellos.",
		},
		confidence: "baja",
	},
}

// AnalyzeCrash reads the crash report and the tail of the game log and
// explains what happened. It never fails: if it cannot find a known cause it
// returns a generic analysis with the raw exception (if any).
func AnalyzeCrash(crashText, gameOutput string, exitCode int) CrashAnalysis {
	analysis := CrashAnalysis{
		ExitCode:   exitCode,
		Confidence: "baja",
		Advice: []string{
			"Abre el registro completo para ver el contexto exacto del cierre.",
			"Prueba a jugar sin mods para saber si el culpable es uno de ellos.",
		},
	}

	text := crashText
	if strings.TrimSpace(text) == "" {
		text = gameOutput
	}
	if strings.TrimSpace(text) == "" {
		analysis.Title = "El juego se cerró sin dejar rastro"
		analysis.Summary = "No hay ni reporte de crash ni salida del juego: murió antes de poder escribir nada."
		return analysis
	}

	lower := strings.ToLower(text)

	// 1. Known signature: the first match explains what happened.
	for _, sig := range knownSignatures {
		for _, m := range sig.matchers {
			if strings.Contains(lower, m) {
				analysis.Title = sig.title
				analysis.Summary = sig.summary
				analysis.Advice = sig.advice
				analysis.Confidence = sig.confidence
				analysis.Found = true
				break
			}
		}
		if analysis.Found {
			break
		}
	}

	// 2. The exception itself (and the "caused by" chain).
	exception, message, frames := extractException(text)
	if exception != "" {
		analysis.Exception = exception
		analysis.Message = message
	}
	analysis.Stack = frames

	// 3. The culprit: the first frame that is neither Minecraft nor the JDK.
	if culprit := findCulprit(frames); culprit != "" {
		analysis.Culprit = culprit
		if !analysis.Found {
			analysis.Title = "Error dentro de " + shortPackage(culprit)
			analysis.Summary = "El fallo viene de esta clase: " + culprit + "."
			analysis.Confidence = "media"
			analysis.Found = true
		}
	}

	// 4. Without any signature but with an exception: explain it generically.
	if !analysis.Found && exception != "" {
		analysis.Title = "El juego falló con " + exception
		analysis.Summary = message
		if analysis.Summary == "" {
			analysis.Summary = "El juego terminó de forma inesperada."
		}
		analysis.Confidence = "media"
		analysis.Found = true
	}

	// 5. Without anything: the exit code is all we know.
	if !analysis.Found {
		analysis.Title = "El juego se cerró sin dejar rastro"
		analysis.Summary = "No se encontró ninguna causa concreta: solo consta el código de salida " + itoa(exitCode) + "."
	}

	return analysis
}

// extractException pulls the exception header, its message and the first
// stack frames out of a crash report.
func extractException(text string) (exception string, message string, frames []string) {
	lines := strings.Split(text, "\n")
	inStack := false
	for _, raw := range lines {
		line := strings.TrimRight(raw, "\r")
		trimmed := strings.TrimSpace(line)

		// "Caused by: ..." wins over the outer exception: it is the real cause.
		if m := causeLine.FindStringSubmatch(line); m != nil {
			rest := strings.TrimSpace(m[1])
			if em := exceptionLine.FindStringSubmatch(rest); em != nil {
				exception = em[1]
				message = strings.TrimSpace(em[2])
			} else {
				exception = rest
			}
			inStack = false
			continue
		}

		if !inStack {
			if em := exceptionLine.FindStringSubmatch(trimmed); em != nil {
				exception = em[1]
				message = strings.TrimSpace(em[2])
				inStack = true
				continue
			}
		}

		if fm := stackFrame.FindStringSubmatch(line); fm != nil {
			if len(frames) < 12 {
				frames = append(frames, strings.TrimSpace(line))
			}
			continue
		}
	}
	return exception, message, frames
}

// findCulprit returns the first class in the stack that does not belong to
// Minecraft, Mojang or the JDK: that is the one that usually did the damage.
func findCulprit(frames []string) string {
	for _, frame := range frames {
		m := stackFrame.FindStringSubmatch(frame)
		if m == nil {
			continue
		}
		class := m[1]
		if isVanillaClass(class) {
			continue
		}
		return class
	}
	return ""
}

// isVanillaClass tells apart the classes of the game and the JDK from the
// ones that come from a mod.
func isVanillaClass(class string) bool {
	for _, prefix := range []string{
		"net.minecraft.",
		"com.mojang.",
		"java.",
		"javax.",
		"jdk.",
		"sun.",
		"com.google.",
		"org.lwjgl.",
		"net.fabricmc.",
		"cpw.mods.",
		"org.spongepowered.",
		"it.unimi.",
		"org.apache.logging.",
	} {
		if strings.HasPrefix(class, prefix) {
			return true
		}
	}
	return false
}

// shortPackage trims a class name to its package (three last segments).
func shortPackage(class string) string {
	parts := strings.Split(class, ".")
	if len(parts) <= 3 {
		return class
	}
	return strings.Join(parts[len(parts)-3:], ".")
}

// itoa converts an int to text without importing strconv everywhere.
func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	neg := n < 0
	if neg {
		n = -n
	}
	var b []byte
	for n > 0 {
		b = append([]byte{byte('0' + n%10)}, b...)
		n /= 10
	}
	if neg {
		b = append([]byte{'-'}, b...)
	}
	return string(b)
}
