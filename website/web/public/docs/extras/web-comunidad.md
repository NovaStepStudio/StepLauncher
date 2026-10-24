# Web y comunidad

> Qué ofrece esta web además del launcher: descargas, historial, FAQ, panel de cuenta y comunidad.

## Esta web, sección por sección

- **Inicio (`/`):** presentación, características y accesos a descarga.
- **Descarga (`/download`):** última estable + betas/alphas, por plataforma, directo de GitHub.
- **Historial (`/changelog`):** todas las versiones con sus notas Markdown originales, filtros por canal y buscador.
- **FAQ (`/faq`):** respuestas cortas con buscador, temas y reportes de seguridad (Triage, VirusTotal, SmartScreen).
- **Docs (`/docs`):** esta documentación que estás leyendo, renderizada con Marked desde `/docs/*.md`.
- **Acerca de (`/about`):** proyecto, cómo funciona, stack y ecosistema.
- **Branding (`/branding`):** kit oficial (banners e iconos).
- **Créditos (`/credits`):** librerías, fuentes y herramientas open source.
- **Privacidad (`/privacy`) y Términos (`/terms`):** reglas en español.

Todo es responsive: funciona en móvil, tablet y escritorio, con botones táctiles y sin scroll horizontal.

## Panel de cuenta (`/dashboard`)

Con sesión iniciada gestionás:

- **Perfil:** nombre, avatar, datos visibles y estado online.
- **Skins y capas:** subida y vista previa en **3D** (skinview3d, sin renderer casero ni imágenes planas).
- **Seguridad:** cambio de contraseña, cierre de sesiones, sesiones de juego.
- **Amigos:** buscar, agregar y ver perfiles de la comunidad.
- **Notificaciones:** avisos del sistema y de comunidad.
- **Archivos/cosméticos:** según lo habilitado en tu cuenta.

La sesión queda guardada solo en tu navegador/dispositivo. En dispositivos compartidos, cerrá sesión al terminar.

## Comunidad

- **Buscar jugadores:** desde `/community/account` buscás por nombre y ves perfiles, cosméticos y datos de Minecraft.
- **Perfiles públicos:** cada `@usuario` tiene su página con lo que ese usuario hizo público.
- **Reglas básicas:** no suplantar, no spam, no contenido ilegal. El detalle está en Términos.
- **Ayuda:** Discord y GitHub enlazados en el pie. Para errores del launcher, traé tu log y tu versión (ver Solución de problemas).

## Cuentas web vs. cuentas de juego

- Tu **cuenta StepLauncher** sirve para la web (panel, amigos, cosméticos) y como identidad **Yggdrasil** en el juego si jugás online.
- El **modo offline** no usa tu cuenta web en el juego.
- Los **servidores Yggdrasil externos** usan sus propias cuentas, separadas de la tuya.

## Privacidad en la web

- Se guarda lo mínimo: correo, usuario, perfil, texturas y sesiones.
- Cada usuario solo toca su propia información (reglas en Supabase).
- Podés ver, editar y cerrar sesiones desde el panel; para borrar la cuenta completa con todos sus datos, pedilo por GitHub.
- Nunca se muestran en la UI tokens, endpoints internos ni detalles de sesión: los errores visibles son genéricos en español y el detalle técnico queda en consola solo en desarrollo.
