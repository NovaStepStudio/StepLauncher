# Cuentas y Yggdrasil

> Tu identidad en el juego: modo offline, modo online, protocolo Yggdrasil, texturas, authlib-injector y servidores externos.

## Las dos formas de jugar

### Modo offline

- Jugás **sin verificar tu identidad** con ningún servicio.
- Tu nombre y UUID son locales; tu cuenta no se comparte con nadie.
- Ideal para probar, jugar solo o en LAN casera.
- Muchos servidores públicos **no te dejarán entrar** en offline (exigen identidad verificada).

### Modo online (Yggdrasil)

1. Iniciás sesión en el launcher contra el servicio Yggdrasil que elijas (StepLauncher u otro externo).
2. El launcher obtiene tus datos: **nombre, UUID y texturas** (skin + capa).
3. Al lanzar, el juego usa **authlib-injector** para presentarse con esa identidad.
4. Es el propio **Minecraft** el que comparte tu identidad con el servidor donde entrás, para que el servidor te verifique y te deje pasar.

Nada se envía a Mojang o Microsoft: StepLauncher nunca verifica tu identidad con ellos ni les manda tus datos personales.

## Qué es Yggdrasil

**Yggdrasil** es el nombre del protocolo abierto de autenticación que usaba el launcher oficial para verificar jugadores (nombre, UUID, texturas y sesiones). StepLauncher implementa un servicio **compatible** con ese protocolo, pero **independiente**:

- Cualquiera puede crear una cuenta gratis de StepLauncher y usarla donde sea aceptada.
- Cualquier servidor puede aceptar (o no) la identidad de StepLauncher.
- El launcher además permite agregar **servidores Yggdrasil externos** de terceros, cada uno con sus cuentas y reglas.

Tener cuenta de StepLauncher **no** es tener cuenta premium ni desbloquea la autenticación oficial. Los servidores que exigen cuenta de Mojang/Microsoft la siguen exigiendo.

## Nombre, UUID y texturas

- **Nombre:** tu identidad visible. Único dentro de cada servicio Yggdrasil.
- **UUID:** identificador único que los servidores usan para tus inventarios, protecciones y baneos. Cambiar de servicio cambia tu UUID: tus cosas en un servidor atado a otro UUID no viajan con vos.
- **Skin:** tu aspecto. La subís desde tu panel web y se previsualiza en **3D**.
- **Capa (cape):** accesorio cosmético que se ve en servidores compatibles. También se gestiona desde el panel.

En modo online, estos datos viajan con tu sesión al servidor donde jugás. En modo offline, nadie los recibe.

## Authlib-injector, en criollo

Cuando jugás online, el launcher no "hackea" nada: usa **authlib-injector**, un componente abierto y ampliamente usado que le dice a Minecraft "verificá contra este servidor Yggdrasil en vez del oficial". El flujo es estándar:

1. Vos → servicio Yggdrasil: "soy yo" (login).
2. Servicio → launcher: token + perfil (nombre, UUID, texturas).
3. Minecraft → servidor de juego: "soy este UUID, verificalo".
4. Servidor de juego → servicio Yggdrasil: "¿este jugador es legítimo y tiene esta sesión?".
5. Si coincide, entrás.

Tus credenciales quedan **solo en tu dispositivo** y en el servicio que elegiste. Nunca pongas tu contraseña de StepLauncher en un servicio externo: cada uno usa sus propios datos.

## Servidores Yggdrasil externos

Podés agregar la dirección de un servidor Yggdrasil de terceros en el launcher y usar sus cuentas. Tené en cuenta:

- Son **ajenos**: no los operamos, no controlamos su seguridad ni su disponibilidad.
- Leé sus reglas antes de conectarte y usalos **bajo tu responsabilidad**.
- Cada servicio tiene sus propios usuarios y contraseñas: no reutilices tu contraseña de StepLauncher ahí.
- Si un servidor externo cierra o te banea, tu cuenta de StepLauncher sigue intacta, pero tu identidad en ese servicio no.

## Seguridad de tu cuenta

- Usá una contraseña **única** para StepLauncher (no la de tu correo ni la de Minecraft oficial).
- Activá las opciones de seguridad del panel (cierre de sesiones, revisión de sesiones de juego).
- Cerrá sesión en dispositivos compartidos.
- Si sospechás robo, cambiá la contraseña y cerrá todas las sesiones desde el panel.
- El detalle de qué datos se guardan y cómo borrarlos está en Privacidad y en Solución de problemas.

## Preguntas rápidas

- **¿Necesito internet para jugar?** Para descargar y para online, sí. En offline podés jugar mundos locales sin conexión una vez descargado todo.
- **¿Puedo cambiar mi nombre?** Sí, desde el panel, respetando disponibilidad y las reglas de cada servicio.
- **¿Mi skin se ve en todos lados?** En servidores que acepten tu Yggdrasil, sí. En offline o servidores que no lo acepten, verás el Steve/Alex por defecto.
- **¿Puedo usar mi cuenta oficial y la de StepLauncher?** Son mundos distintos: la oficial verifica con Microsoft; la de StepLauncher con su Yggdrasil. No se mezclan ni se convierten.
