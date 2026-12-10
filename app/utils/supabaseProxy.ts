// Cuándo y cómo el navegador habla con Supabase a través del Worker (/supabase/**, ver
// server/routes/supabase/[...ruta].ts) en vez de ir directo a *.supabase.co, que desde algunas
// redes de Perú no carga. Lógica pura, probada en supabaseProxy.spec.ts.

export const PREFIJO_SUPABASE = '/supabase'

/**
 * El proxy se usa cuando la API también va por el Worker (apiBase relativo, "/api": producción).
 * En desarrollo apiBase es http://localhost:3000/api y se habla con Supabase directo.
 */
export function usaProxySupabase(apiBase: string | undefined): boolean {
  return typeof apiBase === 'string' && apiBase.startsWith('/')
}

/** URL con la que se crea el cliente de Supabase del navegador. */
export function urlClienteSupabase(supabaseUrl: string, apiBase: string | undefined, origen: string): string {
  return usaProxySupabase(apiBase) ? `${origen}${PREFIJO_SUPABASE}` : supabaseUrl
}

/**
 * Clave de localStorage de la sesión: la misma que supabase-js arma con la URL original
 * (sb-<ref>-auth-token). Sin fijarla, al pasar al proxy cambiaría y todos perderían la sesión.
 */
export function claveSesionSupabase(supabaseUrl: string): string {
  return `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`
}

/** Cambia https://<ref>.supabase.co/... por <origen>/supabase/... en un texto. */
export function reescribirUrlSupabase(texto: string, supabaseUrl: string, origen: string): string {
  const base = supabaseUrl.replace(/\/+$/, '')
  return texto.startsWith(`${base}/`) ? `${origen}${PREFIJO_SUPABASE}${texto.slice(base.length)}` : texto
}

/**
 * Recorre una respuesta JSON del backend y reescribe toda URL de Supabase (URLs firmadas de
 * COA/fichas/archivos, avatares públicos). Devuelve una copia solo donde algo cambió.
 */
export function reescribirUrlsSupabase<T>(dato: T, supabaseUrl: string, origen: string): T {
  if (typeof dato === 'string') return reescribirUrlSupabase(dato, supabaseUrl, origen) as T
  if (Array.isArray(dato)) return dato.map((d) => reescribirUrlsSupabase(d, supabaseUrl, origen)) as T
  if (dato && typeof dato === 'object' && Object.getPrototypeOf(dato) === Object.prototype) {
    const salida: Record<string, unknown> = {}
    for (const [clave, valor] of Object.entries(dato)) salida[clave] = reescribirUrlsSupabase(valor, supabaseUrl, origen)
    return salida as T
  }
  return dato
}
