import axios from 'axios'
import { toast } from 'vue-sonner'
import { reescribirUrlsSupabase, usaProxySupabase } from '~/utils/supabaseProxy'

let instance: ReturnType<typeof axios.create> | null = null

export function useApi() {
  if (!instance) {
    const config = useRuntimeConfig()
    instance = axios.create({
      baseURL: config.public.apiBase,
      headers: { 'Content-Type': 'application/json' },
    })

    // Una cuenta desactivada por un admin responde 403 con este código en
    // cualquier endpoint: se cierra la sesión al instante, sin esperar a que
    // la persona recargue. Con `cerrandoSesion` se evita repetirlo cuando
    // varios requests en vuelo fallan a la vez.
    // En producción las URLs de Supabase que manda el backend (COA, fichas, archivos, avatares)
    // se cambian por <este dominio>/supabase/..., porque *.supabase.co no carga desde algunas redes.
    const supabaseUrl = config.public.supabaseUrl as string | undefined
    const reescribir = supabaseUrl && usaProxySupabase(config.public.apiBase as string)
    let cerrandoSesion = false
    instance.interceptors.response.use((respuesta) => {
      if (reescribir) respuesta.data = reescribirUrlsSupabase(respuesta.data, supabaseUrl, window.location.origin)
      return respuesta
    }, async (error) => {
      // Segundo factor: el backend lo exige aunque el frontend no lo haya pedido
      // (sesión de otra pestaña, factor activado desde otro dispositivo...).
      const codigo403 = error?.response?.status === 403 ? error.response.data?.code : undefined
      const ruta = typeof window !== 'undefined' ? window.location.pathname : ''
      if (codigo403 === 'MFA_REQUERIDO' && ruta !== '/verificar-mfa') {
        await navigateTo('/verificar-mfa')
      } else if (codigo403 === 'MFA_ENROLAR' && ruta !== '/mi-cuenta') {
        toast.error(error.response.data.message ?? 'Activa la verificación en dos pasos')
        await navigateTo('/mi-cuenta?mfa=obligatorio')
      }

      if (error?.response?.status === 403 && error.response.data?.code === 'CUENTA_DESACTIVADA' && !cerrandoSesion) {
        cerrandoSesion = true
        try {
          toast.error(error.response.data.message ?? 'Tu cuenta está desactivada')
          await useAuth().logout()
          await navigateTo('/login')
        } finally {
          cerrandoSesion = false
        }
      }
      return Promise.reject(error)
    })

    instance.interceptors.request.use(async (requestConfig) => {
      const supabase = useSupabaseClient()
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token

      if (token) {
        requestConfig.headers.Authorization = `Bearer ${token}`
      }

      return requestConfig
    })
  }
  return instance
}