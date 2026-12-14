import { describe, it, expect } from 'vitest'
import { carpetaAceptaDocumentos } from './carpetaAceptaDocumentos'

describe('carpetaAceptaDocumentos', () => {
  it('en KPIs solo RI y DS', () => {
    expect(carpetaAceptaDocumentos({ modulo: 'KPIS', tipo: 'RI' })).toBe(true)
    expect(carpetaAceptaDocumentos({ modulo: 'KPIS', tipo: 'DS' })).toBe(true)
    for (const tipo of ['ANIO', 'PROCESO', 'PERIODO', null] as const) {
      expect(carpetaAceptaDocumentos({ modulo: 'KPIS', tipo })).toBe(false)
    }
  })

  it('en ISO, la raíz del año y Obsoleto', () => {
    expect(carpetaAceptaDocumentos({ modulo: 'ISO', tipo: 'ANIO' })).toBe(true)
    expect(carpetaAceptaDocumentos({ modulo: 'ISO', tipo: 'OBSOLETO' })).toBe(true)
  })
})
