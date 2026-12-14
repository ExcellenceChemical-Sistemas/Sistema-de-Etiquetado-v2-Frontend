// Validación de archivos elegidos con el botón o arrastrados desde el explorador.
// Es una validación de cortesía (el backend valida lo mismo): solo da el error
// al toque, antes de subir nada.

export const TAMANO_MAXIMO_ARCHIVO = 10 * 1024 * 1024 // 10MB, igual que el backend

export const EXTENSIONES_DOCUMENTO_KPIS = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx']
export const EXTENSIONES_PDF = ['.pdf']

export interface ArchivoRechazado {
  nombre: string
  motivo: string
}

export interface ResultadoValidacion {
  aceptados: File[]
  rechazados: ArchivoRechazado[]
}

export function extensionDe(nombre: string): string {
  const i = nombre.lastIndexOf('.')
  return i <= 0 ? '' : nombre.slice(i).toLowerCase()
}

export function validarArchivos(
  archivos: Iterable<Pick<File, 'name' | 'size'>>,
  opciones: { extensiones: string[]; tamanoMaximo?: number },
): ResultadoValidacion {
  const tamanoMaximo = opciones.tamanoMaximo ?? TAMANO_MAXIMO_ARCHIVO
  const resultado: ResultadoValidacion = { aceptados: [], rechazados: [] }
  for (const archivo of archivos) {
    if (!opciones.extensiones.includes(extensionDe(archivo.name))) {
      resultado.rechazados.push({ nombre: archivo.name, motivo: 'tipo de archivo no permitido' })
    } else if (archivo.size > tamanoMaximo) {
      const mb = Math.round(tamanoMaximo / (1024 * 1024))
      resultado.rechazados.push({ nombre: archivo.name, motivo: `supera los ${mb}MB` })
    } else if (archivo.size === 0) {
      resultado.rechazados.push({ nombre: archivo.name, motivo: 'está vacío' })
    } else {
      resultado.aceptados.push(archivo as File)
    }
  }
  return resultado
}

/** El arrastre trae archivos (no texto ni un enlace de la misma página). */
export function arrastreTraeArchivos(tipos: readonly string[] | null | undefined): boolean {
  return !!tipos && Array.from(tipos).includes('Files')
}
