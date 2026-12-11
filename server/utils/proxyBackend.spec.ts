import { describe, expect, it } from 'vitest'
import { cabecerasPedido, cabecerasRespuesta, urlDestino, urlSupabase } from './proxyBackend'

describe('urlDestino', () => {
  it('pega la ruta y la query al backend sin duplicar barras', () => {
    expect(urlDestino('https://b.onrender.com/', '/api/lotes', '?q=1')).toBe('https://b.onrender.com/api/lotes?q=1')
    expect(urlDestino('https://b.onrender.com', '/api/salud', '')).toBe('https://b.onrender.com/api/salud')
  })
})

describe('cabecerasPedido', () => {
  it('reenvía autorización y tipo, quita host, cf-* y las cabeceras propias que mande el cliente', () => {
    const h = cabecerasPedido(
      new Headers({
        authorization: 'Bearer x',
        'content-type': 'application/json',
        'x-agent-token': 'a',
        host: 'gestion.workers.dev',
        'cf-connecting-ip': '1.1.1.1',
        'x-forwarded-for': '9.9.9.9',
        'x-ip-cliente': '6.6.6.6',
        'x-proxy-token': 'inventado',
      }),
      '190.2.2.2',
      'secreto',
    )
    expect(h.get('authorization')).toBe('Bearer x')
    expect(h.get('content-type')).toBe('application/json')
    expect(h.get('x-agent-token')).toBe('a')
    expect(h.get('host')).toBeNull()
    expect(h.get('cf-connecting-ip')).toBeNull()
    expect(h.get('x-forwarded-for')).toBeNull()
    expect(h.get('x-ip-cliente')).toBe('190.2.2.2')
    expect(h.get('x-proxy-token')).toBe('secreto')
  })

  it('sin token configurado no manda x-proxy-token', () => {
    const h = cabecerasPedido(new Headers({ 'x-proxy-token': 'inventado' }), '190.2.2.2', undefined)
    expect(h.get('x-proxy-token')).toBeNull()
  })
})

describe('cabecerasRespuesta', () => {
  it('quita content-encoding y content-length, deja el resto', () => {
    const h = cabecerasRespuesta(
      new Headers({ 'content-type': 'application/pdf', 'content-encoding': 'gzip', 'content-length': '10' }),
    )
    expect(h.get('content-type')).toBe('application/pdf')
    expect(h.get('content-encoding')).toBeNull()
    expect(h.get('content-length')).toBeNull()
  })
})

describe('urlSupabase', () => {
  const S = 'https://abc.supabase.co/'
  it('reenvía auth y storage quitando el prefijo /supabase', () => {
    expect(urlSupabase(S, '/supabase/auth/v1/token', '?grant_type=password')).toBe(
      'https://abc.supabase.co/auth/v1/token?grant_type=password',
    )
    expect(urlSupabase(S, '/supabase/storage/v1/object/sign/coa/a.pdf', '?token=t')).toBe(
      'https://abc.supabase.co/storage/v1/object/sign/coa/a.pdf?token=t',
    )
  })
  it('no reenvía el resto de Supabase', () => {
    expect(urlSupabase(S, '/supabase/rest/v1/Usuario', '')).toBeNull()
    expect(urlSupabase(S, '/supabase/auth/v1', '')).toBeNull()
    expect(urlSupabase(S, '/api/salud', '')).toBeNull()
  })
})
