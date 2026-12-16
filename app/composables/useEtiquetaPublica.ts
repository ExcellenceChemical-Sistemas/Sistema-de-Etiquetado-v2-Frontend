import { reescribirUrlsSupabase, usaProxySupabase } from '~/utils/supabaseProxy'

export interface EtiquetaPublica {
  producto: string
  numeroLote: string
  fabricante: string
  fechaFabricacion: string
  fechaVencimiento: string
  // Opcionales: un backend anterior no los manda.
  fechaEsMuestreo?: boolean
  sinVencimiento?: boolean
  cantidadNeta: string | null
  unidadNeta: 'KG' | 'GR' | 'ML' | 'L'
  pesoBruto: string
  unidadBruto: 'KG' | 'GR'
  tara: string | null
  tieneCoa: boolean
  tieneFds: boolean
  pictogramasGhs: string[]
  palabraAdvertencia: 'PELIGRO' | 'ATENCION' | null
  frasesH: string[]
  frasesP: string[]
  etiquetadoEn: string
  impreso: boolean
}

// Sin useApi a propósito: esta página la abre quien escanea el QR, sin sesión,
// así que no hay Bearer que adjuntar ni cliente de Supabase que inicializar.
export function useEtiquetaPublica() {
  const { public: { apiBase, supabaseUrl } } = useRuntimeConfig()
  const base = `${apiBase}/publico/etiquetas`

  // Mismo cambio de URL que hace useApi: el cliente que escanea el QR también puede estar en una
  // red que no llega a *.supabase.co.
  async function porProxy(pedido: Promise<{ url: string }>) {
    const r = await pedido
    return supabaseUrl && usaProxySupabase(apiBase as string)
      ? reescribirUrlsSupabase(r, supabaseUrl as string, window.location.origin)
      : r
  }

  function obtener(token: string) {
    return $fetch<EtiquetaPublica>(`${base}/${encodeURIComponent(token)}`)
  }

  function urlCoa(token: string, descargar: boolean) {
    return porProxy($fetch<{ url: string }>(`${base}/${encodeURIComponent(token)}/coa`, {
      query: descargar ? { descargar: '1' } : undefined,
    }))
  }

  function urlFds(token: string, descargar: boolean) {
    return porProxy($fetch<{ url: string }>(`${base}/${encodeURIComponent(token)}/fds`, {
      query: descargar ? { descargar: '1' } : undefined,
    }))
  }

  return { obtener, urlCoa, urlFds }
}
