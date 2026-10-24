// Barrel del dominio Welcome (pantalla de bienvenida del primer arranque).
// Reexporta la vista y las piezas que otras partes necesitan (las paletas,
// por ejemplo, las lee el resumen del paso final).
//
// El `export default` es el que usa App.vue al cargar la pantalla bajo demanda
// (`defineAsyncComponent`): así el dominio entero (con sus 7 pasos) sale en su
// propio chunk y no engorda el arranque, que solo lo necesita en el primer
// lanzamiento.
export { default } from './Welcome.vue'
export { default as Welcome } from './Welcome.vue'
export { useWelcome } from './Welcome'
export { WELCOME_STEPS } from './Types'
export type { WelcomeStepId, WelcomeStepMeta } from './Types'
export { WELCOME_PALETTES, applyPalette, isPaletteActive } from './Palettes'
export type { WelcomePalette } from './Palettes'