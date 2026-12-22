// utils/listaMaestra.ts
// Lista maestra de documentos ISO (GET /documentos/lista-maestra): vigentes de un
// año (raíz ISO-SGC-<año>) y los que pasaron a Obsoleto. Evidencia ISO 9001 7.5.
import type { MotivoObsoleto } from '~/composables/useCarpetas'

export type TipoDocumento = 'PDF' | 'WORD' | 'EXCEL' | 'POWERPOINT'

export const TIPOS_DOCUMENTO: { valor: TipoDocumento; etiqueta: string }[] = [
  { valor: 'PDF', etiqueta: 'PDF' },
  { valor: 'WORD', etiqueta: 'Word' },
  { valor: 'EXCEL', etiqueta: 'Excel' },
  { valor: 'POWERPOINT', etiqueta: 'PowerPoint' },
]

export function etiquetaTipo(tipo: string): string {
  return TIPOS_DOCUMENTO.find((t) => t.valor === tipo)?.etiqueta ?? tipo
}

export interface DocumentoListaMaestra {
  id: number
  nombre: string
  tipo: TipoDocumento
  fechaSubida: string
  subidoPor: string
}

export type EstadoRevision = 'AL_DIA' | 'POR_VENCER' | 'VENCIDA'

/** Mismo plazo que revision-documentos.ts del backend (que es quien calcula el estado). */
export const DIAS_AVISO_REVISION = 30

export const ESTADOS_REVISION: { valor: EstadoRevision; etiqueta: string }[] = [
  { valor: 'VENCIDA', etiqueta: 'Vencida' },
  { valor: 'POR_VENCER', etiqueta: 'Por vencer' },
  { valor: 'AL_DIA', etiqueta: 'Al día' },
]

export function etiquetaEstadoRevision(estado: EstadoRevision): string {
  return ESTADOS_REVISION.find((e) => e.valor === estado)?.etiqueta ?? estado
}

export function claseEstadoRevision(estado: EstadoRevision): string {
  switch (estado) {
    case 'VENCIDA':
      return 'border-destructive/40 bg-destructive/10 text-destructive'
    case 'POR_VENCER':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
    default:
      return 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
  }
}

export interface DocumentoVigente extends DocumentoListaMaestra {
  ultimaRevisionEn: string | null
  ultimaRevisionPorNombre: string | null
  proximaRevision: string
  estadoRevision: EstadoRevision
  lectura: EstadoLectura
}

/** Confirmación de lectura de un vigente (ver lectura-documentos.ts en el backend). */
export interface EstadoLectura {
  /** Cuántos lo tienen que leer (quienes hoy lo ven por su acceso a ISO). */
  requeridos: number
  confirmados: number
  pendientes: { id: number; nombre: string }[]
  /** Más nueva primero; incluye a quien ya no tiene acceso. */
  confirmaciones: { usuarioId: number; usuarioNombre: string; leidoEn: string }[]
}

/** "3 de 5", o "—" si nadie lo tiene que leer. */
export function textoLectura(l: EstadoLectura): string {
  return l.requeridos ? `${l.confirmados} de ${l.requeridos}` : '—'
}

/** Verde si lo leyeron todos, ámbar si falta alguien (mismos colores que la revisión). */
export function claseLectura(l: EstadoLectura): string {
  if (!l.requeridos) return 'border-border text-muted-foreground'
  return l.pendientes.length
    ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
    : 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
}

/** Cuántos vigentes tienen a alguien que todavía no los leyó. */
export function contarConLecturaPendiente(docs: DocumentoVigente[]): number {
  return docs.filter((d) => d.lectura.pendientes.length > 0).length
}

/** Vencidas primero, después las que vencen antes: el orden en que hay que revisarlas. */
export function ordenarPorRevision(docs: DocumentoVigente[]): DocumentoVigente[] {
  const peso: Record<EstadoRevision, number> = { VENCIDA: 0, POR_VENCER: 1, AL_DIA: 2 }
  return [...docs].sort(
    (a, b) =>
      peso[a.estadoRevision] - peso[b.estadoRevision] ||
      a.proximaRevision.localeCompare(b.proximaRevision) ||
      a.nombre.localeCompare(b.nombre),
  )
}

export function contarPorEstadoRevision(docs: DocumentoVigente[]): Record<EstadoRevision, number> {
  const r: Record<EstadoRevision, number> = { VENCIDA: 0, POR_VENCER: 0, AL_DIA: 0 }
  for (const d of docs) r[d.estadoRevision]++
  return r
}

export interface DocumentoObsoleto extends DocumentoListaMaestra {
  obsoletoEn: string | null
  motivoObsoleto: MotivoObsoleto | null
  detalleObsoleto: string | null
  obsoletoPorNombre: string | null
}

export interface ListaMaestra {
  anio: number
  anios: number[]
  vigentes: DocumentoVigente[]
  obsoletos: DocumentoObsoleto[]
}

/** Minúsculas y sin tildes, para que "revision" encuentre "Revisión". */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

/** Filtra en memoria por nombre y tipo: la lista de un año es chica. */
export function filtrarDocumentos<T extends DocumentoListaMaestra>(
  docs: T[],
  buscar: string,
  tipo?: TipoDocumento,
): T[] {
  const q = normalizar(buscar.trim())
  return docs.filter((d) => (!tipo || d.tipo === tipo) && (!q || normalizar(d.nombre).includes(q)))
}

/** Cuántos hay de cada tipo, para el resumen de arriba de la tabla. */
export function contarPorTipo(docs: DocumentoListaMaestra[]): Record<TipoDocumento, number> {
  const r: Record<TipoDocumento, number> = { PDF: 0, WORD: 0, EXCEL: 0, POWERPOINT: 0 }
  for (const d of docs) if (d.tipo in r) r[d.tipo]++
  return r
}
