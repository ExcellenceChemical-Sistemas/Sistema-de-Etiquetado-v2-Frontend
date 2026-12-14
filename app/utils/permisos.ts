// utils/permisos.ts
// Fuente única de verdad en el frontend para los recursos/acciones de permisos.
// Debe reflejar el enum de usuarios.dto.ts (backend). Si se agrega un recurso
// allá, agregarlo también acá.

// COA no es un recurso propio: subir/reemplazar/eliminar el COA de un lote se
// controla con LOTES.puedeEditar (ver lotes.controller.ts en el backend). No
// se lista acá para no ofrecer en el grid un permiso que ningún guard consulta.
// PEDIDOS, COTIZACIONES y CLIENTES son recursos separados a propósito: los encargados son
// personas distintas (una despacha pedidos, otra cotiza, y Clientes lo puede llevar alguien
// más) — antes compartían PEDIDOS y no se podía otorgar acceso a uno sin los otros.
export const RECURSOS = ['LOTES', 'PRODUCTOS', 'FABRICANTES', 'PROVEEDORES', 'PLANTILLAS', 'USUARIOS', 'ETIQUETAS', 'PEDIDOS', 'COTIZACIONES', 'CLIENTES', 'REGISTRO_LIMPIEZA'] as const
export type Recurso = (typeof RECURSOS)[number]

export const RECURSO_LABEL: Record<Recurso, string> = {
  LOTES: 'Lotes',
  PRODUCTOS: 'Productos',
  FABRICANTES: 'Fabricantes',
  PROVEEDORES: 'Proveedores',
  PLANTILLAS: 'Plantillas',
  USUARIOS: 'Usuarios',
  ETIQUETAS: 'Generar Etiquetas',
  PEDIDOS: 'Pedidos',
  COTIZACIONES: 'Cotizaciones',
  CLIENTES: 'Clientes',
  // Sin controller propio en el backend (ver prisma/schema.prisma): puedeVer gatea la
  // pantalla, puedeCrear el botón "Nuevo registro". Editar/Eliminar no se usan todavía
  // (no hay acción que editar o eliminar un registro desde este sistema).
  REGISTRO_LIMPIEZA: 'Registro de limpieza',
}

export const ACCIONES = [
  { key: 'puedeVer', label: 'Ver' },
  { key: 'puedeCrear', label: 'Crear' },
  { key: 'puedeEditar', label: 'Editar' },
  { key: 'puedeEliminar', label: 'Eliminar' },
] as const

export interface PermisoAcciones {
  puedeVer: boolean
  puedeCrear: boolean
  puedeEditar: boolean
  puedeEliminar: boolean
}

export type PermisosState = Record<Recurso, PermisoAcciones>

export interface Permiso extends PermisoAcciones {
  recurso: Recurso
}

export interface Usuario {
  id: number
  nombre: string
  email?: string
  esAdmin: boolean
  /** false = cuenta desactivada por un admin (sin acceso, historial conservado). Ausente = activa. */
  activo?: boolean
  /** Cuándo y quién desactivó la cuenta (solo lo devuelve GET /usuarios, para el admin). */
  desactivadoEn?: string | null
  desactivadoPor?: { id: number; nombre: string } | null
  /**
   * Gestiona accesos de KPIs/ISO de otros usuarios. NO implica acceso propio
   * al contenido: para ver algo dentro de KPIs/ISO necesita que se le asignen
   * sus propios accesos, igual que a cualquier otro usuario.
   * Opcional hasta que corra la migración que agrega el campo en el backend.
   */
  esAdminKpis?: boolean
  /**
   * Refrigerio del usuario, en minutos desde medianoche (ej. 720 = 12:00pm). Ambos null/ausentes
   * = sin configurar. Usado por AlertasPedidosService (backend) para no contarlo como hora hábil.
   */
  refrigerioInicioMinutos?: number | null
  refrigerioFinMinutos?: number | null
  /** Lo devuelve /usuarios/me; null o ausente si el usuario no subió foto. */
  avatarUrl?: string | null
  permisos: Permiso[]
  accesosIndicador?: AccesoIndicador[]
  accesoIso?: AccesoISO | null
}

/** Crea un estado inicial en blanco (los 6 módulos en false) */
export function crearPermisosStateVacio(): PermisosState {
  return Object.fromEntries(
    RECURSOS.map((r) => [r, { puedeVer: false, puedeCrear: false, puedeEditar: false, puedeEliminar: false }])
  ) as PermisosState
}

/** Vuelca los permisos que trae un usuario (array parcial) sobre un PermisosState en blanco */
export function poblarPermisosState(state: PermisosState, permisos: Permiso[]) {
  for (const p of permisos) {
    if (state[p.recurso]) {
      state[p.recurso] = {
        puedeVer: p.puedeVer,
        puedeCrear: p.puedeCrear,
        puedeEditar: p.puedeEditar,
        puedeEliminar: p.puedeEliminar,
      }
    }
  }
}

/** Convierte un PermisosState de vuelta al array que espera el backend */
export function permisosStateAArray(state: PermisosState): Permiso[] {
  return RECURSOS.map((recurso) => ({ recurso, ...state[recurso] }))
}


// ─── KPIs / Documentación ISO ───
// Modelo granular de 5 permisos booleanos independientes por ámbito (sección
// 1.1 de contexto-fase3-kpis-iso.md). Reemplaza a los niveles fijos
// LECTURA/ESCRITURA y VISUALIZACION/EDICION_TOTAL, que quedaron obsoletos
// junto con los enums TipoAccesoIndicador/TipoAccesoISO del backend.

export const PROCESOS_INDICADOR = [
  'COMERCIAL',
  'COMPRAS',
  'ALMACEN_DISTRIBUCION',
  'CONTROL_CALIDAD',
  'SGC',
  'DIRECCION_PLANEAMIENTO',
  'RRHH',
  'SERVICIOS_GENERALES',
] as const
export type ProcesoIndicador = (typeof PROCESOS_INDICADOR)[number]

export const PROCESO_INDICADOR_LABEL: Record<ProcesoIndicador, string> = {
  COMERCIAL: 'Comercial',
  COMPRAS: 'Compras',
  ALMACEN_DISTRIBUCION: 'Almacén y Distribución',
  CONTROL_CALIDAD: 'Control de Calidad',
  SGC: 'SGC',
  DIRECCION_PLANEAMIENTO: 'Dirección y Planeamiento',
  RRHH: 'RR.HH',
  SERVICIOS_GENERALES: 'Servicios Generales',
}

/** Las 5 acciones del modelo granular, en el orden en que van en el grid. */
export const ACCIONES_DOCUMENTO = [
  { key: 'puedeVer', label: 'Ver' },
  { key: 'puedeDescargar', label: 'Descargar' },
  { key: 'puedeAdjuntar', label: 'Adjuntar' },
  { key: 'puedeEditar', label: 'Editar' },
  { key: 'puedeEliminar', label: 'Eliminar' },
] as const
export type AccionDocumento = (typeof ACCIONES_DOCUMENTO)[number]['key']

export interface AccesoDocumentoAcciones {
  puedeVer: boolean
  puedeDescargar: boolean
  puedeAdjuntar: boolean
  puedeEditar: boolean
  puedeEliminar: boolean
}

/** Fila de accesos_indicador: los 5 flags para un proceso concreto. */
export interface AccesoIndicador extends AccesoDocumentoAcciones {
  proceso: ProcesoIndicador
}

/**
 * Fila de accesos_iso: los 5 flags para ISO en general + la carpeta Obsoleto.
 * gestionaObsoleto acopla ver+editar de Obsoleto en un solo booleano a
 * propósito (punto 3 de la sesión 9); no se desglosa en los 5.
 */
export interface AccesoISO extends AccesoDocumentoAcciones {
  gestionaObsoleto: boolean
}

export type AccesosKpisIsoState = {
  indicador: Record<ProcesoIndicador, AccesoDocumentoAcciones>
  iso: AccesoISO
}

function accionesVacias(): AccesoDocumentoAcciones {
  return {
    puedeVer: false,
    puedeDescargar: false,
    puedeAdjuntar: false,
    puedeEditar: false,
    puedeEliminar: false,
  }
}

/** true si tiene al menos un flag activo, o sea si hace falta una fila en la BD. */
function tieneAlgunAcceso(acciones: AccesoDocumentoAcciones): boolean {
  return ACCIONES_DOCUMENTO.some(({ key }) => acciones[key])
}

export function crearAccesosKpisIsoStateVacio(): AccesosKpisIsoState {
  return {
    indicador: Object.fromEntries(
      PROCESOS_INDICADOR.map((p) => [p, accionesVacias()])
    ) as Record<ProcesoIndicador, AccesoDocumentoAcciones>,
    iso: { ...accionesVacias(), gestionaObsoleto: false },
  }
}

/**
 * Acepta cualquier objeto que traiga los accesos, no un Usuario completo: la
 * respuesta de GET /usuarios/:id/accesos-kpis-iso es parcial (id, nombre,
 * avatarUrl + accesos), sin permisos ni esAdmin.
 *
 * Copia campo por campo a propósito: las filas de accesosIndicador traen el id
 * de Prisma, que cambia en cada guardado porque el PATCH borra y recrea las
 * filas. Acá se indexa por `proceso`, que es la clave estable.
 */
export function poblarAccesosKpisIsoState(
  state: AccesosKpisIsoState,
  usuario: Pick<Usuario, 'accesosIndicador' | 'accesoIso'>,
) {
  for (const proceso of PROCESOS_INDICADOR) {
    state.indicador[proceso] = accionesVacias()
  }

  for (const a of usuario.accesosIndicador ?? []) {
    // proceso desconocido = enum desincronizado con el backend, se ignora
    if (!state.indicador[a.proceso]) continue
    state.indicador[a.proceso] = {
      puedeVer: a.puedeVer,
      puedeDescargar: a.puedeDescargar,
      puedeAdjuntar: a.puedeAdjuntar,
      puedeEditar: a.puedeEditar,
      puedeEliminar: a.puedeEliminar,
    }
  }

  const iso = usuario.accesoIso
  state.iso = iso
    ? {
        puedeVer: iso.puedeVer,
        puedeDescargar: iso.puedeDescargar,
        puedeAdjuntar: iso.puedeAdjuntar,
        puedeEditar: iso.puedeEditar,
        puedeEliminar: iso.puedeEliminar,
        gestionaObsoleto: iso.gestionaObsoleto,
      }
    : { ...accionesVacias(), gestionaObsoleto: false }
}

/** true si están marcados los 5 permisos de cada proceso, los 5 de ISO y Obsoleto. */
export function accesosKpisIsoCompletos(state: AccesosKpisIsoState): boolean {
  const completo = (acciones: AccesoDocumentoAcciones) => ACCIONES_DOCUMENTO.every(({ key }) => acciones[key])
  return (
    PROCESOS_INDICADOR.every((p) => completo(state.indicador[p])) &&
    completo(state.iso) &&
    state.iso.gestionaObsoleto
  )
}

/**
 * Marca (o desmarca) de una vez todos los accesos de KPIs/ISO: los 5 permisos
 * de cada proceso, los 5 de ISO y Obsoleto. Modifica el estado en el lugar
 * porque el diálogo lo tiene en un `reactive`.
 */
export function marcarTodosAccesosKpisIso(state: AccesosKpisIsoState, valor: boolean) {
  for (const proceso of PROCESOS_INDICADOR) {
    for (const { key } of ACCIONES_DOCUMENTO) state.indicador[proceso][key] = valor
  }
  for (const { key } of ACCIONES_DOCUMENTO) state.iso[key] = valor
  state.iso.gestionaObsoleto = valor
}

/**
 * Convierte el estado al DTO del backend. Los procesos sin ningún flag activo
 * no se mandan (el backend borra la fila), y accesoIso va en null cuando no
 * hay nada marcado — mismo criterio que tenía SIN_ACCESO con los niveles.
 */
export function accesosKpisIsoStateADto(state: AccesosKpisIsoState) {
  return {
    accesosIndicador: PROCESOS_INDICADOR.filter((p) => tieneAlgunAcceso(state.indicador[p])).map((p) => ({
      proceso: p,
      ...state.indicador[p],
    })),
    accesoIso:
      tieneAlgunAcceso(state.iso) || state.iso.gestionaObsoleto ? { ...state.iso } : null,
  }
}
