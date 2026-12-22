// composables/useCarpetas.ts

/** Espeja el enum TipoCarpeta del backend (schema.prisma). */
export type TipoCarpeta = 'ANIO' | 'PROCESO' | 'PERIODO' | 'RI' | 'DS' | 'OBSOLETO'

export interface Carpeta {
  id: number
  nombre: string
  carpetaPadreId: number | null
  modulo: 'KPIS' | 'ISO'
  tipo: TipoCarpeta | null
  proceso: string | null
}

/** Espeja el enum TipoArchivoDocumento del backend. */
export type TipoArchivoDocumento = 'PDF' | 'WORD' | 'EXCEL' | 'POWERPOINT'

/** Espeja el enum MotivoObsoleto del backend. Etiquetas en utils/obsoleto.ts. */
export type MotivoObsoleto = 'NUEVA_VERSION' | 'ELIMINADO' | 'FUSIONADO' | 'CAMBIO_CODIGO' | 'OTRO'

export interface Archivo {
  id: number
  carpetaId: number
  nombre: string
  tipo: TipoArchivoDocumento
  storagePath: string
  fechaSubida: string
  /** Se llenan cuando el documento pasó de la raíz de ISO a Obsoleto. */
  obsoletoEn?: string | null
  motivoObsoleto?: MotivoObsoleto | null
  detalleObsoleto?: string | null
  obsoletoPorNombre?: string | null
}

/**
 * Un nodo del breadcrumb / cadena de ancestros que devuelve GET /carpetas/:id/ruta.
 * `tipo` es null en las carpetas que no tienen uno propio (una subcarpeta
 * anidada dentro de Obsoleto, por ejemplo): la pista de que está en esa rama
 * está en sus ancestros, ver useAccesoKpisIso.estaEnObsoleto.
 */
export interface NodoRuta {
  id: number
  nombre: string
  tipo: TipoCarpeta | null
}

export interface ContenidoCarpeta {
  carpeta: Carpeta
  subcarpetas: Carpeta[]
  archivos: Archivo[]
}

export function useCarpetas() {
  const api = useApi()

  const listarRaices = () => api.get<Carpeta[]>('/carpetas/raiz').then((r) => r.data)

  const listarContenido = (id: number) =>
    api.get<ContenidoCarpeta>(`/carpetas/${id}`).then((r) => r.data)

  const obtenerRuta = (id: number) =>
    api.get<NodoRuta[]>(`/carpetas/${id}/ruta`).then((r) => r.data)

  /**
   * Cambio de año (solo esAdmin): crea el árbol de `anio` y copia los
   * documentos vigentes de la raíz ISO de `anioOrigen` (por defecto anio - 1).
   * Ver AniosKpisService en el backend para qué se copia y qué no.
   */
  const clonarAnio = (anio: number, anioOrigen?: number) =>
    api
      .post<ResultadoClonadoAnio>('/carpetas/anios', { anio, anioOrigen })
      .then((r) => r.data)

  /**
   * Deshace un "Crear año" hecho por error (solo esAdmin). El backend solo lo
   * permite con el año más nuevo, si queda otro y si nadie trabajó en él.
   */
  const eliminarAnio = (anio: number) =>
    api
      .delete<{ anio: number; documentosBorrados: number }>(`/carpetas/anios/${anio}`)
      .then((r) => r.data)

  return { listarRaices, listarContenido, obtenerRuta, clonarAnio, eliminarAnio }
}

export interface ResultadoClonadoAnio {
  anio: number
  anioOrigen: number
  raizKpisId: number
  raizIsoId: number
  documentosCopiados: number
}

// composables/useCarpetas.ts  (agregar al final del archivo existente)
/** Respuesta de GET /documentos/lecturas/pendientes. */
export interface PendientesLectura {
  raizId: number | null
  documentos: { id: number; nombre: string; tipo: TipoArchivoDocumento; fechaSubida: string }[]
}

export function useArchivos() {
  const api = useApi()

  const subir = (carpetaId: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return api
      .post(`/carpetas/${carpetaId}/archivos`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  }

  const eliminar = (archivoId: number) =>
    api.delete(`/archivos/${archivoId}`).then((r) => r.data)

  /** Mueve un documento vigente de la raíz de ISO a Obsoleto (no lo borra). */
  const pasarAObsoleto = (archivoId: number, motivo: MotivoObsoleto, detalle?: string) =>
    api
      .post<Archivo>(`/archivos/${archivoId}/obsoleto`, { motivo, detalle: detalle?.trim() || undefined })
      .then((r) => r.data)

  /**
   * URL firmada del archivo. `para: 'ver'` la pide el visor de Word/Excel del sistema:
   * el backend la anota como "abrió" en el registro de actividad en vez de "descargó".
   */
  const obtenerUrl = (archivoId: number, para?: 'ver') =>
    api
      .get<{ url: string }>(`/archivos/${archivoId}/url`, { params: para ? { para } : undefined })
      .then((r) => r.data.url)

  /**
   * PowerPoint convertido a PDF por el backend. La primera vez que se abre una
   * presentación la convierte LibreOffice y puede tardar; las siguientes, no.
   */
  const obtenerUrlVistaPdf = (archivoId: number) =>
    api
      .get<{ url: string }>(`/archivos/${archivoId}/vista-pdf`, { timeout: 180_000 })
      .then((r) => r.data.url)

  /**
   * Bytes de un PDF para el visor propio, con la sesión del usuario: el backend no
   * entrega una URL firmada que se pueda copiar y abrir sin sesión. Es la única vía
   * para quien ve un PDF de ISO sin poder descargarlo (/url le da 403).
   */
  const obtenerContenidoPdf = (archivoId: number) =>
    api
      .get<ArrayBuffer>(`/archivos/${archivoId}/contenido`, { responseType: 'arraybuffer' })
      .then((r) => r.data)

  /** "Lo leí": confirmación de lectura de un documento vigente de ISO. */
  const confirmarLectura = (archivoId: number) =>
    api
      .post<{ archivoId: number; leidoEn: string }>(`/archivos/${archivoId}/leido`)
      .then((r) => r.data)

  /**
   * Documentos vigentes de ISO (año más nuevo) que el usuario tiene que leer y no
   * confirmó. Vacío si no tiene acceso propio a ISO. `raizId` = carpeta ISO-SGC-<año>.
   */
  const pendientesLectura = () =>
    api.get<PendientesLectura>('/documentos/lecturas/pendientes').then((r) => r.data)

  return {
    subir,
    eliminar,
    pasarAObsoleto,
    obtenerUrl,
    obtenerUrlVistaPdf,
    obtenerContenidoPdf,
    confirmarLectura,
    pendientesLectura,
  }
}