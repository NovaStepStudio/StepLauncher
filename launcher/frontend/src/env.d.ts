/// <reference types="vite/client" />

// Shim de módulos .vue: vue-tsc resuelve los SFC con su plugin de Volar, pero
// cuando se ejecuta bajo Bun sin Node instalado ese plugin no se activa y los
// imports de componentes fallan con TS2307. Esta declaración mantiene el
// type-check en verde con Bun puro sin cambiar el resto de la configuración.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}
