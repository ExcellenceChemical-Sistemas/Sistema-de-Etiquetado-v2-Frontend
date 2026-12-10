import { createClient } from '@supabase/supabase-js'
import { claveSesionSupabase, urlClienteSupabase } from './supabaseProxy'

let client: ReturnType<typeof createClient> | null = null

export function useSupabaseClient() {
  if (!client) {
    const config = useRuntimeConfig()
    const supabaseUrl = config.public.supabaseUrl as string
    // En producción va por el Worker (/supabase), ver utils/supabaseProxy.ts.
    client = createClient(
      urlClienteSupabase(supabaseUrl, config.public.apiBase as string, window.location.origin),
      config.public.supabaseAnonKey as string,
      { auth: { storageKey: claveSesionSupabase(supabaseUrl) } },
    )
  }
  return client
}
