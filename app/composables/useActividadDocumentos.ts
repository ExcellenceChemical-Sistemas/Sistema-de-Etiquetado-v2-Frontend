// composables/useActividadDocumentos.ts
// Lectura del registro de actividad de documentos de KPIs/ISO. Solo esAdmin o
// esAdminKpis (EsAdminKpisGuard en el backend). Funciones simples, sin caché,
// igual que el resto del módulo (useCarpetas).
import {
  paramsActividad,
  type FiltrosActividad,
  type PaginaActividad,
} from '~/utils/actividadDocumentos'

/** Tope del backend por pedido; la exportación a Excel pide hasta esto. */
export const MAXIMO_EXPORTACION = 5000

export function useActividadDocumentos() {
  const api = useApi()

  const listar = (filtros: FiltrosActividad, pagina: number, porPagina = 50) =>
    api
      .get<PaginaActividad>('/documentos/actividad', { params: paramsActividad(filtros, pagina, porPagina) })
      .then((r) => r.data)

  const usuarios = () =>
    api.get<{ id: number; nombre: string }[]>('/documentos/actividad/usuarios').then((r) => r.data)

  return { listar, usuarios }
}
