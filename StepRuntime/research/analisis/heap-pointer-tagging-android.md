# Heap pointer tagging de Android 16: la JVM muere en `free()`

## Resumen

Tras corregir el orden de precarga, la JVM arranca y GL4ES se inicializa, pero
el proceso muere con `SIGABRT` en el hilo `GC Thread#0`:

```
F libc    : Pointer tag for 0x6c73aaa760 was truncated, see
            'https://source.android.com/devices/tech/debug/tagged-pointers'.
F libc    : Fatal signal 6 (SIGABRT), code -1 (SI_QUEUE) in tid 1835
            (GC Thread#0), pid 414 (io.steplauncher)
```

El tombstone muestra la cadena `abort` → `free` de `libc` → `libjvm.so`. No es
un fallo de Minecraft ni del enlazador: es el *heap pointer tagging* que Android
16 activa por defecto para las aplicaciones.

## Por qué pasa

Android etiqueta los punteros que devuelve `malloc()` con una etiqueta en los
bits altos y la comprueba al liberar. En `libc` de Android 16,
`MaybeUntagAndCheckPointer()` aborta si la etiqueta del puntero se truncó:

```cpp
if ((ptr_int & PointerCheckMask()) != FixedPointerTag()) {
    async_safe_fatal(
        "Pointer tag for %p was truncated, see "
        "'https://source.android.com/devices/tech/debug/tagged-pointers'.",
        ptr);
}
```

El JRE 17 de Pojav hace `free()` de un puntero cuya etiqueta se ha perdido por
el camino, así que el proceso muere en cuanto el hilo GC libera esa memoria.
El tombstone lo confirma con `tagged_addr_ctrl: PR_TAGGED_ADDR_ENABLE`.

## Cómo lo resuelve Pojav

El manifiesto de Pojav desactiva el etiquetado para toda la aplicación:

```xml
<application
    android:allowNativeHeapPointerTagging="false"
    ...>
```

Con esa opción, `libc` pone a cero `FixedPointerTag()` y `PointerCheckMask()`,
de modo que `free()` acepta también los punteros que ya se habían etiquetado y
no aborta. No desactiva MTE ni HWASan: solo el etiquetado del *heap* de bionic.

## Solución en StepLauncher

El mismo atributo debe estar en el `<application>` de
`build/android/app/src/main/AndroidManifest.xml`:

```xml
<application
    android:allowBackup="true"
    android:allowNativeHeapPointerTagging="false"
    ...>
```

`wails3 task android:package` no regenera el manifiesto si el proyecto Android
ya existe, así que el cambio persiste. Si Wails vuelve a generar
`build/android/`, hay que reañadirlo; está documentado en
`launcher/AndroidPatches/LEEME.md` junto a los parches Java.

## Cómo verificar

- El registro del juego ya no muestra `Pointer tag for … was truncated`.
- El proceso deja de morir con `SIGABRT` y Minecraft continúa el arranque.
- El hilo `GC Thread#0` sigue vivo y la JVM puede seguir inicializando LWJGL.
