// Capturas de previsualización por dominio (`web/assets/capturesPreview/`, versión 2.7).
// Imports estáticos para que Vite las incluya en el bundle final.
// Cada carga de la web elige una al azar del dominio y queda fija
// (no hay rotación dinámica).
// Personalización y Bienvenida ya no se muestran como capturas a propósito:
// la personalización es demasiado amplia para resumirla en una sola imagen
// y la pantalla de bienvenida no aporta en la vidriera.
import mainMenu from '../../../assets/capturesPreview/MainMenu/Desktop-Home.png';
import downloadPreInstall from '../../../assets/capturesPreview/Download/Desktop-DownloadPreInstallVersionPanel.png';
import downloadInstall from '../../../assets/capturesPreview/Download/Desktop-DownloadInstallMinecraftPanel.png';
import instanceHome from '../../../assets/capturesPreview/Instances/Desktop-InstanceHomePanel.png';
import instanceOverview from '../../../assets/capturesPreview/Instances/Desktop-InstanceOverviewPanel.png';
import modsPanel from '../../../assets/capturesPreview/Mods/Desktop-ModPanel.png';
import newsPanel from '../../../assets/capturesPreview/News/Desktop-NewsPanel.png';
import inGame from '../../../assets/capturesPreview/Playing/Desktop-InGameMinecraft.png';
import androidHome from '../../../assets/capturesPreview/Android/Mobile-Home.jpg';
import androidBootstrap from '../../../assets/capturesPreview/Android/Mobile-BootstrapStep.jpg';

export type DominioCaptura =
    | 'MainMenu'
    | 'Download'
    | 'Instances'
    | 'Mods'
    | 'News'
    | 'Playing'
    | 'Android';

const POR_DOMINIO: Record<DominioCaptura, string[]> = {
    MainMenu: [mainMenu],
    Download: [downloadPreInstall, downloadInstall],
    Instances: [instanceHome, instanceOverview],
    Mods: [modsPanel],
    News: [newsPanel],
    Playing: [inGame],
    Android: [androidHome, androidBootstrap],
};

// Todas las capturas de un dominio, para las secciones que dejan cambiar de imagen.
export function capturasDe(dominio: DominioCaptura): string[] {
    return POR_DOMINIO[dominio] ?? [];
}

// Una al azar por carga: se calcula en el setup del componente y no cambia más.
export function capturaAlAzar(dominio: DominioCaptura): string {
    const lista = POR_DOMINIO[dominio];
    if (lista.length === 0) return '';
    return lista[Math.floor(Math.random() * lista.length)] ?? lista[0] ?? '';
}

// Índice fijo curado a mano por sección: las escénicas donde la UI apenas se
// ve quedan fuera de los apartados principales (Hero, Tour, secciones).
export function capturaEn(dominio: DominioCaptura, indice: number): string {
    const lista = POR_DOMINIO[dominio];
    if (lista.length === 0) return '';
    return lista[indice] ?? lista[0] ?? '';
}
