import { ref } from 'vue';
import { useReducedMotion, useScroll, useTransform } from 'motion-v';

// Paralaje suave para las capturas de una sección: apenas se mueven al
// entrar y salir del viewport. Si el usuario pidió reducir movimiento,
// el valor queda fijo en 0.
export function useParallax(distancia = 22) {
    const objetivo = ref<HTMLElement | null>(null);
    const reducido = useReducedMotion();

    const { scrollYProgress } = useScroll({
        target: objetivo,
        offset: ['start end', 'end start'],
    });

    const y = useTransform(scrollYProgress, (progreso) => {
        if (reducido.value) return 0;
        return (0.5 - progreso) * distancia * 2;
    });

    return { objetivo, y };
}
