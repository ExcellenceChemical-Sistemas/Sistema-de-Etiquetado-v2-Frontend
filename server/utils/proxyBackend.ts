// Lógica pura del reenvío de /api a Render (ver server/routes/api/[...ruta].ts). Separada para
// poder probarla con vitest sin levantar Nitro.

/** Cabeceras del navegador que no se reenvían: las arma de nuevo fetch o Cloudflare, o son nuestras. */
const NO_REENVIAR_PEDIDO = new Set([
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'expect',
  'x-forwarded-for',
  'x-forwarded-proto',
  'x-forwarded-host',
  'x-real-ip',
  'x-ip-cliente',
  'x-proxy-token',
])

/** Cabeceras de la respuesta de Render que no se devuelven tal cual (el cuerpo ya viene descomprimido). */
const NO_REENVIAR_RESPUESTA = new Set(['content-encoding', 'content-length', 'transfer-encoding', 'connection'])

export function urlDestino(backendUrl: string, pathname: string, search: string): string {
  // pathname ya empieza con /api, igual que las rutas del backend (prefijo global "api").
  return `${backendUrl.replace(/\/+$/, '')}${pathname}${search}`
}

export function cabecerasPedido(
  origen: Headers,
  ipCliente: string | undefined,
  tokenProxy: string | undefined,
): Headers {
  const salida = new Headers()
  origen.forEach((valor, nombre) => {
    const n = nombre.toLowerCase()
    if (NO_REENVIAR_PEDIDO.has(n) || n.startsWith('cf-')) return
    salida.set(nombre, valor)
  })
  if (ipCliente) salida.set('x-ip-cliente', ipCliente)
  if (tokenProxy) salida.set('x-proxy-token', tokenProxy)
  return salida
}

export function cabecerasRespuesta(origen: Headers): Headers {
  const salida = new Headers()
  origen.forEach((valor, nombre) => {
    if (!NO_REENVIAR_RESPUESTA.has(nombre.toLowerCase())) salida.append(nombre, valor)
  })
  return salida
}

/** Prefijo con el que el navegador llama a Supabase a través del Worker (server/routes/supabase/). */
export const PREFIJO_SUPABASE = '/supabase'

/**
 * Solo se reenvía lo que el navegador usa: inicio de sesión (auth) y archivos con URL firmada o
 * pública (storage). El resto de Supabase (rest, realtime...) no pasa, para no abrir un proxy general.
 */
const RUTAS_SUPABASE_PERMITIDAS = ['/auth/v1/', '/storage/v1/']

/** URL de Supabase a la que va /supabase/<ruta>, o null si esa ruta no se reenvía. */
export function urlSupabase(supabaseUrl: string, pathname: string, search: string): string | null {
  if (!pathname.startsWith(`${PREFIJO_SUPABASE}/`)) return null
  const ruta = pathname.slice(PREFIJO_SUPABASE.length)
  if (!RUTAS_SUPABASE_PERMITIDAS.some((p) => ruta.startsWith(p))) return null
  return `${supabaseUrl.replace(/\/+$/, '')}${ruta}${search}`
}
