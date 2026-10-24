// Lógica de la cabecera común de los pasos de la bienvenida.
// Solo cablea lo que la plantilla pinta: el icono del paso, su título y la
// línea de apoyo de debajo.

// Props de la cabecera del paso.
export interface StepHeadProps {
  // Icono animado del paso (el del catálogo WELCOME_STEPS).
  icon: unknown
  // Título del paso.
  title: string
  // Texto de apoyo bajo el título.
  subtitle: string
}

// Devuelve los datos tal cual (la cabecera no tiene estado propio).
export function useStepHead(props: StepHeadProps) {
  return { icon: props.icon, title: props.title, subtitle: props.subtitle }
}