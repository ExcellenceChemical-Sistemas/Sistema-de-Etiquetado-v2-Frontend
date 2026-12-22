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

export interface DocumentoObsoleto extends DocumentoListaMaestra {
  obsoletoEn: string | null
  motivoObsoleto: MotivoObsoleto | null
  detalleObsoleto: string | null
  obsoletoPorNombre: string | null
}

export interface ListaMaestra {
  anio: number
  anios: number[]
  vigentes: DocumentoListaMaestra[]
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
