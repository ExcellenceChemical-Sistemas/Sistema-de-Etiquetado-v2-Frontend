// utils/actividadDocumentos.ts
// Registro de actividad de documentos de KPIs/ISO (GET /documentos/actividad).
// Espeja ACCIONES_DOCUMENTO de actividad-documentos.service.ts del backend.

export type AccionDocumento = 'SUBIDO' | 'ABIERTO' | 'DESCARGADO' | 'ELIMINADO' | 'PASADO_A_OBSOLETO' | 'REVISADO' | 'LEIDO'

export const ACCIONES_DOCUMENTO: { valor: AccionDocumento; etiqueta: string }[] = [
  { valor: 'SUBIDO', etiqueta: 'Subió' },
  { valor: 'ABIERTO', etiqueta: 'Abrió' },
  { valor: 'DESCARGADO', etiqueta: 'Descargó' },
  { valor: 'ELIMINADO', etiqueta: 'Eliminó' },
  { valor: 'PASADO_A_OBSOLETO', etiqueta: 'Pasó a Obsoleto' },
  { valor: 'REVISADO', etiqueta: 'Marcó revisado' },
  { valor: 'LEIDO', etiqueta: 'Confirmó lectura' },
]

export function etiquetaAccion(accion: string): string {
  return ACCIONES_DOCUMENTO.find((a) => a.valor === accion)?.etiqueta ?? accion
}

/** Color del badge: lo que saca un documento de circulación se distingue a simple vista. */
export function claseAccion(accion: string): string {
  switch (accion) {
    case 'ELIMINADO':
      return 'border-destructive/40 bg-destructive/10 text-destructive'
    case 'PASADO_A_OBSOLETO':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
    case 'REVISADO':
    case 'LEIDO':
      return 'border-sky-600/40 bg-sky-600/10 text-sky-800 dark:text-sky-300'
    case 'SUBIDO':
      return 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
    default:
      return 'border-border bg-muted text-foreground'
  }
}

export interface RegistroActividad {
  id: number
  accion: AccionDocumento
  archivoId: number | null
  archivoNombre: string
  tipoArchivo: string | null
  modulo: string
  carpetaId: number | null
  carpetaRuta: string
  usuarioId: number | null
  usuarioNombre: string
  detalle: string | null
  createdAt: string
}

export interface PaginaActividad {
  items: RegistroActividad[]
  total: number
  pagina: number
  porPagina: number
}

export interface FiltrosActividad {
  desde?: string
  hasta?: string
  usuarioId?: number
  accion?: AccionDocumento
  buscar?: string
}

/** Fecha YYYY-MM-DD en hora de Perú (UTC-5), que es como el backend interpreta los filtros. */
export function fechaPeru(d: Date = new Date()): string {
  return new Date(d.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

/** Rango por defecto: los últimos 30 días, hoy incluido. */
export function rangoPorDefecto(hoy: Date = new Date()): { desde: string; hasta: string } {
  const desde = new Date(hoy.getTime() - 29 * 24 * 60 * 60 * 1000)
  return { desde: fechaPeru(desde), hasta: fechaPeru(hoy) }
}

/** Query string para el backend: sin los filtros vacíos. */
export function paramsActividad(f: FiltrosActividad, pagina: number, porPagina: number) {
  const p: Record<string, string | number> = { pagina, porPagina }
  if (f.desde) p.desde = f.desde
  if (f.hasta) p.hasta = f.hasta
  if (f.usuarioId) p.usuarioId = f.usuarioId
  if (f.accion) p.accion = f.accion
  const buscar = f.buscar?.trim()
  if (buscar) p.buscar = buscar
  return p
}
