import type { Carpeta } from '~/composables/useCarpetas'

/**
 * Espeja `carpetaAceptaDocumentos` del backend (src/carpetas/estructura-anual.ts):
 * en KPIs solo se sube en RI y DS; el año, INDICADORES, los procesos y los
 * períodos solo agrupan carpetas. En ISO, la raíz del año y Obsoleto.
 */
export function carpetaAceptaDocumentos(carpeta: Pick<Carpeta, 'modulo' | 'tipo'>): boolean {
  if (carpeta.modulo === 'ISO') return true
  return carpeta.tipo === 'RI' || carpeta.tipo === 'DS'
}
