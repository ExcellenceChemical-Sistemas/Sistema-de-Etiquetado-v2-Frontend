// composables/useListaMaestra.ts
// Lista maestra de documentos ISO. Solo esAdmin o esAdminKpis (EsAdminKpisGuard en
// el backend). Función simple, sin caché, igual que el resto del módulo.
import type { EstadoRevision, ListaMaestra } from '~/utils/listaMaestra'

export function useListaMaestra() {
  const api = useApi()

  /** Sin `anio`, el backend devuelve el más nuevo. */
  const obtener = (anio?: number) =>
    api.get<ListaMaestra>('/documentos/lista-maestra', { params: anio ? { anio } : {} }).then((r) => r.data)

  /** Marca un documento vigente como revisado hoy; la próxima revisión pasa a dentro de un año. */
  const marcarRevisado = (archivoId: number, observacion?: string) =>
    api
      .post<{
        id: number
        ultimaRevisionEn: string
        ultimaRevisionPorNombre: string
        proximaRevision: string
        estadoRevision: EstadoRevision
      }>(`/documentos/lista-maestra/${archivoId}/revisado`, { observacion: observacion?.trim() || undefined })
      .then((r) => r.data)

  return { obtener, marcarRevisado }
}
