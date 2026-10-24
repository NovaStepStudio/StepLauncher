// Reportes de seguridad del FAQ (`web/assets/capturesPreview/Reports/`).
// Las capturas se importan de forma estática para que Vite las incluya
// en el bundle final, igual que en `capturas.ts`.
// Para sumar un análisis nuevo con el tiempo: guardá el PNG en su carpeta
// (Triage/ o VirusTotal/), agregá la entrada al JSON y mapeá el nombre
// del archivo a su import en CAPTURAS.
import triageJson from '../../assets/capturesPreview/Reports/Triage/Triage-links.json';
import virustotalJson from '../../assets/capturesPreview/Reports/VirusTotal/VirusTotal-links.json';
import triageCaptura from '../../assets/capturesPreview/Reports/Triage/Triage-StepLauncher-Analize.png';
import virustotalCaptura from '../../assets/capturesPreview/Reports/VirusTotal/VirusTotal-StepLauncher-Analize.png';
import smartScreenCaptura from '../../assets/capturesPreview/Reports/Windows Defender/SmartScreen-Defender.png';

export interface AnalisisSeguridad {
    fecha: string;
    archivo: string;
    veredicto: string;
    puntaje: string;
    reporte: string;
    captura: string;
}

interface EntradaJson {
    fecha: string;
    archivo: string;
    veredicto: string;
    puntaje: string;
    reporte: string;
    captura: string;
}

// Nombre de archivo del JSON → imagen del bundle. Si una entrada apunta
// a un PNG todavía no mapeado, queda fuera hasta que se importe acá.
const CAPTURAS: Record<string, string> = {
    'Triage-StepLauncher-Analize.png': triageCaptura,
};

function conCaptura(entradas: EntradaJson[]): AnalisisSeguridad[] {
    return entradas
        .filter((e) => CAPTURAS[e.captura] !== undefined)
        .map((e) => ({ ...e, captura: CAPTURAS[e.captura] ?? '' }));
}

const crudo = triageJson as { analisis?: EntradaJson[] };

// Análisis de Triage del instalador de Windows, del más nuevo al más viejo.
export const ANALISIS_TRIAGE: AnalisisSeguridad[] = conCaptura(crudo.analisis ?? []);

export interface DeteccionMotor {
    motor: string;
    resultado: string;
}

export interface AnalisisVirusTotal {
    fecha: string;
    archivo: string;
    sha256: string;
    veredicto: string;
    reporte: string;
    captura: string;
    detecciones: DeteccionMotor[];
}

interface EntradaVtJson {
    fecha: string;
    archivo: string;
    sha256: string;
    veredicto: string;
    reporte: string;
    captura: string;
    detecciones: DeteccionMotor[];
}

// Igual que con Triage: si la entrada apunta a un PNG no importado acá,
// queda fuera hasta que se mapee.
const CAPTURAS_VT: Record<string, string> = {
    'VirusTotal-StepLauncher-Analize.png': virustotalCaptura,
};

// Análisis públicos de VirusTotal del instalador de Windows.
const vtCrudo = virustotalJson as { analisis?: EntradaVtJson[] };
export const ANALISIS_VIRUSTOTAL: AnalisisVirusTotal[] = (vtCrudo.analisis ?? [])
    .filter((e) => CAPTURAS_VT[e.captura] !== undefined)
    .map((e) => ({ ...e, captura: CAPTURAS_VT[e.captura] ?? '' }));

// Aviso de SmartScreen de Microsoft Defender (falso positivo por falta de
// firma y reputación, ver el FAQ de Seguridad y antivirus).
export const CAPTURA_SMARTSCREEN = smartScreenCaptura;
