import { describe, it, expect } from 'vitest'
import { agruparRaicesPorAnio, anioDeRaiz, aniosExistentes, anioSugerido } from './aniosKpis'

const kpis = (nombre: string) => ({ nombre, modulo: 'KPIS' as const })
const iso = (nombre: string) => ({ nombre, modulo: 'ISO' as const })

describe('anioDeRaiz', () => {
  it('lee el año de una raíz KPIS y de una ISO', () => {
    expect(anioDeRaiz(kpis('2026'))).toBe(2026)
    expect(anioDeRaiz(iso('ISO-SGC-2027'))).toBe(2027)
  })

  it('null si el nombre no sigue el esquema o el módulo no coincide', () => {
    expect(anioDeRaiz(kpis('Archivo viejo'))).toBeNull()
    expect(anioDeRaiz(iso('2026'))).toBeNull()
    expect(anioDeRaiz(kpis('ISO-SGC-2026'))).toBeNull()
  })
})

describe('aniosExistentes', () => {
  it('une las dos raíces de cada año y ordena', () => {
    expect(
      aniosExistentes([iso('ISO-SGC-2027'), kpis('2026'), iso('ISO-SGC-2026'), kpis('2027')]),
    ).toEqual([2026, 2027])
  })

  it('cuenta un año aunque tenga una sola raíz (año a medias)', () => {
    expect(aniosExistentes([kpis('2026'), kpis('2027')])).toEqual([2026, 2027])
  })
})

describe('anioSugerido', () => {
  it('propone el siguiente al último y copia desde ese', () => {
    expect(anioSugerido([kpis('2026'), iso('ISO-SGC-2026')])).toEqual({ anio: 2027, origen: 2026 })
    expect(
      anioSugerido([kpis('2026'), iso('ISO-SGC-2026'), kpis('2027'), iso('ISO-SGC-2027')]),
    ).toEqual({ anio: 2028, origen: 2027 })
  })

  it('sin años previos propone el actual y sin origen', () => {
    expect(anioSugerido([], new Date(2026, 11, 4))).toEqual({ anio: 2026, origen: null })
  })
})

describe('agruparRaicesPorAnio', () => {
  it('junta KPIs e ISO de cada año, del más nuevo al más viejo', () => {
    const r = agruparRaicesPorAnio([
      kpis('2026'),
      kpis('2027'),
      iso('ISO-SGC-2026'),
      iso('ISO-SGC-2027'),
    ])
    expect(r.anios.map((a) => [a.anio, a.kpis?.nombre, a.iso?.nombre])).toEqual([
      [2027, '2027', 'ISO-SGC-2027'],
      [2026, '2026', 'ISO-SGC-2026'],
    ])
    expect(r.otras).toEqual([])
  })

  it('un año con una sola raíz visible deja la otra en null', () => {
    const r = agruparRaicesPorAnio([iso('ISO-SGC-2026')])
    expect(r.anios).toEqual([{ anio: 2026, kpis: null, iso: iso('ISO-SGC-2026') }])
  })

  it('lo que no sigue el esquema va aparte', () => {
    const r = agruparRaicesPorAnio([kpis('Archivo viejo'), kpis('2026')])
    expect(r.otras).toEqual([kpis('Archivo viejo')])
    expect(r.anios).toHaveLength(1)
  })
})
