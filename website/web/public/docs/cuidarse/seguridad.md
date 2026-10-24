# Seguridad y privacidad

> Código abierto, descargas confiables, qué datos se guardan y cómo cuidarlos.

## Código abierto auditable

- Todo el código (launcher, web, docs) es público bajo **GPL-3.0** en `NovaStepStudio/StepLauncher`.
- Cualquiera puede leer cómo descarga el juego, cómo lanza Java y cómo guarda sesiones.
- Cada release publica sus notas y su `CHECKSUMS-SHA256.txt`. Si el hash coincide, el archivo es el publicado por el proyecto.

## Falsos positivos, explicados

- **SmartScreen ("editor desconocido"):** falta firma digital + poca reputación por ser proyecto joven. Triage marca solo eso (3/10, Unsigned PE), sin malware.
- **VirusTotal 2/70:** dos heurísticas (`Wacatac.B!ml` de Defender y `Malicious.moderate.ml.score` de Trapmine) sobre un binario Go + Wails + WebView2 sin firmar. Sin reglas MITRE/IDS/Sigma, sin comportamiento malicioso. Verificable re-analizando el mismo SHA-256.
- Qué hacer: descargar solo de fuente oficial, verificar hash, excepción puntual al archivo oficial. Nunca desactivar todo el antivirus ni ejecutar archivos de terceros.

## Qué datos guarda StepLauncher

Lo mínimo para funcionar:

- **Cuenta:** correo, nombre de usuario, perfil, avatar, texturas (skin/capa).
- **Sesiones:** login web y sesiones de juego Yggdrasil.
- **Comunidad:** amigos, notificaciones, cosméticos según lo habilitado.
- **Local:** instancias, mundos, Java, música, personalización y logs en tu computadora. Eso no sale a ningún servidor salvo descargas oficiales de archivos de juego.

Cada usuario solo puede tocar su propia información (reglas en Supabase). La sesión queda solo en tu navegador/dispositivo.

## Tus derechos y controles

- Ver y editar todo desde el **panel** (`/dashboard`).
- Cerrar sesiones web y de juego cuando quieras.
- Pedir el **borrado total** de tu cuenta y datos asociados por GitHub.
- Los textos que valen son **Privacidad** y **Términos** de esta web, en español.

## Consejos que sí importan

1. Descargá solo de esta web o GitHub oficial.
2. Contraseña única para StepLauncher; nunca la pongas en servidores Yggdrasil externos.
3. Verificá SHA-256 si tu navegador/antivirus duda.
4. Respaldá mundos antes de actualizar.
5. Cerrá sesión en PCs compartidas.
6. Desconfiá de "packs gratis", "cuentas premium gratis" y launchers modificados: son la vía clásica de robo de sesiones.

## Reportar un problema de seguridad

No lo publiques en Discord ni en issues públicos: escribí por GitHub con asunto claro, versión afectada, pasos para reproducir y log recortado sin credenciales. Si incluye capturas, que no muestren tokens ni correos. El equipo lo revisa y publica la corrección con su nota.
