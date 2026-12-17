import type { Archivo, Carpeta, MotivoObsoleto } from '~/composables/useCarpetas'

/**
 * Motivos por los que un documento de ISO deja de estar vigente. Espeja el enum
 * MotivoObsoleto del backend (schema.prisma); el orden es el de la ventana.
 */
export const MOTIVOS_OBSOLETO: { valor: MotivoObsoleto; etiqueta: string; ayuda: string }[] = [
  { valor: 'NUEVA_VERSION', etiqueta: 'Nueva versión', ayuda: 'Lo reemplaza una versión más nueva.' },
  { valor: 'ELIMINADO', etiqueta: 'Ya no se usa', ayuda: 'Se da de baja sin reemplazo.' },
  { valor: 'FUSIONADO', etiqueta: 'Fusionado', ayuda: 'Se unió con otro documento en uno nuevo.' },
  { valor: 'CAMBIO_CODIGO', etiqueta: 'Cambio de código', ayuda: 'El mismo documento ahora tiene otro código o nombre.' },
  { valor: 'OTRO', etiqueta: 'Otro', ayuda: 'Contá el motivo en la aclaración.' },
]

export const MAX_DETALLE_OBSOLETO = 300

export function etiquetaMotivoObsoleto(motivo: MotivoObsoleto | null | undefined): string {
  return MOTIVOS_OBSOLETO.find((m) => m.valor === motivo)?.etiqueta ?? '—'
}

/** Mismas reglas que PasarObsoletoDto en el backend. null = se puede enviar. */
export function problemaPasoObsoleto(motivo: MotivoObsoleto | null, detalle: string): string | null {
  if (!motivo) return 'Elegí el motivo'
  const limpio = detalle.trim()
  if (motivo === 'OTRO' && !limpio) return 'Contá brevemente por qué deja de estar vigente'
  if (limpio.length > MAX_DETALLE_OBSOLETO) return `La aclaración tiene más de ${MAX_DETALLE_OBSOLETO} caracteres`
  return null
}

/** Raíz de ISO de un año: donde están los documentos vigentes (espeja esRaizIso del backend). */
export function esRaizIso(carpeta: Pick<Carpeta, 'modulo' | 'tipo'>): boolean {
  return carpeta.modulo === 'ISO' && carpeta.tipo === 'ANIO'
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

/** Búsqueda por nombre sin distinguir mayúsculas ni tildes. */
export function filtrarPorNombre<T extends Pick<Archivo, 'nombre'>>(archivos: T[], busqueda: string): T[] {
  const q = normalizar(busqueda)
  if (!q) return archivos
  return archivos.filter((a) => normalizar(a.nombre).includes(q))
}
