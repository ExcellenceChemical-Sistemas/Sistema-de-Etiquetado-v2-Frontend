// utils/visorDocumento.ts
//
// Qué visor propio le corresponde a un documento de KPIs/ISO. El tipo que guarda
// el backend (WORD/EXCEL/POWERPOINT) no alcanza: incluye los formatos viejos de
// Office (.doc/.xls/.ppt), que son binarios y ningún visor del navegador lee.
// Por eso se mira también la extensión del nombre.
import type { TipoArchivoDocumento } from '~/composables/useCarpetas'

export type VisorDocumento = 'pdf' | 'word' | 'excel'

const EXTENSIONES: Partial<Record<TipoArchivoDocumento, { visor: VisorDocumento; ext: string[] }>> = {
  WORD: { visor: 'word', ext: ['docx'] },
  EXCEL: { visor: 'excel', ext: ['xlsx', 'xlsm'] },
}

function extension(nombre: string): string {
  const punto = nombre.lastIndexOf('.')
  return punto < 0 ? '' : nombre.slice(punto + 1).toLowerCase()
}

/**
 * El visor que puede mostrar el archivo, o `null` si solo se puede descargar
 * (PowerPoint, y Word/Excel en formato viejo).
 */
export function visorDeDocumento(archivo: { tipo: TipoArchivoDocumento; nombre: string }): VisorDocumento | null {
  if (archivo.tipo === 'PDF') return 'pdf'
  const regla = EXTENSIONES[archivo.tipo]
  if (!regla) return null
  return regla.ext.includes(extension(archivo.nombre)) ? regla.visor : null
}
