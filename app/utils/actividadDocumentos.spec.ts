import { describe, expect, it } from 'vitest'
import { etiquetaAccion, fechaPeru, paramsActividad, rangoPorDefecto } from './actividadDocumentos'

describe('actividadDocumentos', () => {
  it('fechaPeru usa la hora de Perú, no la UTC', () => {
    // 22/12 a las 02:00 UTC todavía es 21/12 a las 21:00 en Lima
    expect(fechaPeru(new Date('2026-12-22T02:00:00Z'))).toBe('2026-12-21')
    expect(fechaPeru(new Date('2026-12-22T05:00:00Z'))).toBe('2026-12-22')
  })

  it('el rango por defecto son 30 días con hoy incluido', () => {
    expect(rangoPorDefecto(new Date('2026-12-22T15:00:00Z'))).toEqual({
      desde: '2026-11-23',
      hasta: '2026-12-22',
    })
  })

  it('paramsActividad no manda filtros vacíos', () => {
    expect(paramsActividad({ desde: '2026-12-01', buscar: '  ', accion: undefined }, 2, 50)).toEqual({
      pagina: 2,
      porPagina: 50,
      desde: '2026-12-01',
    })
    expect(paramsActividad({ usuarioId: 3, accion: 'ELIMINADO', buscar: ' PR-01 ' }, 1, 50)).toEqual({
      pagina: 1,
      porPagina: 50,
      usuarioId: 3,
      accion: 'ELIMINADO',
      buscar: 'PR-01',
    })
  })

  it('etiqueta de cada acción', () => {
    expect(etiquetaAccion('PASADO_A_OBSOLETO')).toBe('Pasó a Obsoleto')
    expect(etiquetaAccion('DESCONOCIDA')).toBe('DESCONOCIDA')
  })
})
