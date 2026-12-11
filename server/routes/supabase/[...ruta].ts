import { cabecerasPedido, cabecerasRespuesta, urlSupabase } from '../../utils/proxyBackend'

// Reenvía /supabase/auth/v1/** y /supabase/storage/v1/** a Supabase desde el Worker de Cloudflare.
//
// Mismo motivo que /api: desde Perú hay redes que cortan la conexión a *.supabase.co cuando el
// navegador no usa DNS seguro (Edge/Chrome con la config por defecto), y entonces no se puede
// iniciar sesión ni abrir COA/fichas/archivos. A este dominio sí se llega. El cliente de Supabase
// del navegador apunta acá (app/utils/supabase.client.ts) y useApi reescribe las URLs firmadas que
// devuelve el backend (app/utils/supabaseProxy.ts).
//
// Supabase ve la IP de Cloudflare, no la del usuario: su límite de inicios de sesión por IP pasa a
// ser compartido entre todos (Supabase → Authentication → Rate Limits, si alguna vez molesta).
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const pedido = toWebRequest(event)
  const url = new URL(pedido.url)

  const destino = urlSupabase(String(config.public.supabaseUrl ?? ''), url.pathname, url.search)
  if (!config.public.supabaseUrl || !destino) {
    setResponseStatus(event, 404)
    return { statusCode: 404, message: 'No encontrado' }
  }

  const metodo = pedido.method.toUpperCase()
  const conCuerpo = metodo !== 'GET' && metodo !== 'HEAD'

  let respuesta: Response
  try {
    respuesta = await fetch(destino, {
      method: metodo,
      // Sin IP ni token propios: eso es solo para nuestro backend.
      headers: cabecerasPedido(pedido.headers, undefined, undefined),
      body: conCuerpo ? pedido.body : undefined,
      redirect: 'manual',
      ...(conCuerpo ? { duplex: 'half' } : {}),
    } as RequestInit)
  } catch {
    setResponseStatus(event, 502)
    return { statusCode: 502, message: 'No se pudo conectar con el servidor. Probá de nuevo en un momento.' }
  }

  return new Response(respuesta.body, {
    status: respuesta.status,
    statusText: respuesta.statusText,
    headers: cabecerasRespuesta(respuesta.headers),
  })
})
