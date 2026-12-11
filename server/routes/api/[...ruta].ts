import { cabecerasPedido, cabecerasRespuesta, urlDestino } from '../../utils/proxyBackend'

// Reenvía todo /api/** al backend de Render desde el Worker de Cloudflare.
//
// Desde Perú (operadoras fijas y móviles) no se llega a onrender.com, pero sí a Cloudflare, así
// que el navegador y el agente de impresión llaman a <este dominio>/api y es Cloudflare quien
// habla con Render. El backend cuenta el límite de peticiones por la IP real que va en
// x-ip-cliente, y solo la acepta si x-proxy-token coincide con su PROXY_TOKEN.
//
// Variables del Worker (Cloudflare → Settings → Variables and Secrets):
//   NUXT_BACKEND_URL  URL de Render sin /api (por defecto la de producción)
//   NUXT_PROXY_TOKEN  secreto, el mismo valor que PROXY_TOKEN en Render
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const pedido = toWebRequest(event)
  const url = new URL(pedido.url)

  const ipCliente =
    getRequestHeader(event, 'cf-connecting-ip') ?? getRequestIP(event, { xForwardedFor: false })
  const metodo = pedido.method.toUpperCase()
  const conCuerpo = metodo !== 'GET' && metodo !== 'HEAD'

  let respuesta: Response
  try {
    respuesta = await fetch(urlDestino(config.backendUrl, url.pathname, url.search), {
      method: metodo,
      headers: cabecerasPedido(pedido.headers, ipCliente, config.proxyToken || undefined),
      body: conCuerpo ? pedido.body : undefined,
      redirect: 'manual',
      // Necesario para mandar el cuerpo como stream (subida de archivos) sin leerlo entero.
      ...(conCuerpo ? { duplex: 'half' } : {}),
    } as RequestInit)
  } catch {
    // Mismo formato que los errores de Nest, para que los toasts muestren un mensaje legible.
    setResponseStatus(event, 502)
    return { statusCode: 502, message: 'No se pudo conectar con el servidor. Probá de nuevo en un momento.' }
  }

  return new Response(respuesta.body, {
    status: respuesta.status,
    statusText: respuesta.statusText,
    headers: cabecerasRespuesta(respuesta.headers),
  })
})
