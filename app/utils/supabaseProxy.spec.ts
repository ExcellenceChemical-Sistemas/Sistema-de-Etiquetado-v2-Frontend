import { describe, expect, it } from 'vitest'
import {
  claveSesionSupabase,
  reescribirUrlsSupabase,
  urlClienteSupabase,
  usaProxySupabase,
} from './supabaseProxy'

const SUPA = 'https://abcxyz.supabase.co'
const ORIGEN = 'https://gestion.ejemplo.dev'

describe('usaProxySupabase', () => {
  it('solo con apiBase relativo (producción detrás del Worker)', () => {
    expect(usaProxySupabase('/api')).toBe(true)
    expect(usaProxySupabase('http://localhost:3000/api')).toBe(false)
    expect(usaProxySupabase(undefined)).toBe(false)
  })
})

describe('urlClienteSupabase', () => {
  it('apunta al Worker en producción y directo en desarrollo', () => {
    expect(urlClienteSupabase(SUPA, '/api', ORIGEN)).toBe(`${ORIGEN}/supabase`)
    expect(urlClienteSupabase(SUPA, 'http://localhost:3000/api', ORIGEN)).toBe(SUPA)
  })
})

describe('claveSesionSupabase', () => {
  it('es la misma clave que arma supabase-js con la URL original', () => {
    expect(claveSesionSupabase(SUPA)).toBe('sb-abcxyz-auth-token')
  })
})

describe('reescribirUrlsSupabase', () => {
  it('cambia URLs firmadas y públicas en objetos y listas, y deja el resto igual', () => {
    const dato = {
      url: `${SUPA}/storage/v1/object/sign/coa/a.pdf?token=t`,
      lista: [{ avatarUrl: `${SUPA}/storage/v1/object/public/avatars/u.png?v=1`, id: 3 }],
      otro: 'https://otro.com/x',
      nombre: 'texto',
      nulo: null,
      numero: 5,
    }
    expect(reescribirUrlsSupabase(dato, SUPA, ORIGEN)).toEqual({
      url: `${ORIGEN}/supabase/storage/v1/object/sign/coa/a.pdf?token=t`,
      lista: [{ avatarUrl: `${ORIGEN}/supabase/storage/v1/object/public/avatars/u.png?v=1`, id: 3 }],
      otro: 'https://otro.com/x',
      nombre: 'texto',
      nulo: null,
      numero: 5,
    })
  })

  it('no toca un dominio que solo empieza parecido', () => {
    expect(reescribirUrlsSupabase(`${SUPA}.evil.com/x`, SUPA, ORIGEN)).toBe(`${SUPA}.evil.com/x`)
  })
})
