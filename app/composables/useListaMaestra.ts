// composables/useListaMaestra.ts
// Lista maestra de documentos ISO. Solo esAdmin o esAdminKpis (EsAdminKpisGuard en
// el backend). Función simple, sin caché, igual que el resto del módulo.
import type { ListaMaestra } from '~/utils/listaMaestra'

export function useListaMaestra() {
  const api = useApi()

  /** Sin `anio`, el backend devuelve el más nuevo. */
  const obtener = (anio?: number) =>
    api.get<ListaMaestra>('/documentos/lista-maestra', { params: anio ? { anio } : {} }).then((r) => r.data)

  return { obtener }
}
