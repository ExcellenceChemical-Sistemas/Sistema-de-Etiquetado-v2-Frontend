import { describe, expect, it } from 'vitest'
import { loteSchema } from './lote.schema'

const base = { numeroLote: 'L-1', fechaFabricacion: '01/2025', productoId: 1, fabricanteId: 1 }

function errores(datos: Record<string, unknown>) {
  const r = loteSchema.safeParse(datos)
  return r.success ? {} : r.error.flatten().fieldErrors
}

describe('loteSchema — vencimiento', () => {
  it('un lote normal exige la fecha de vencimiento', () => {
    expect(errores(base).fechaVencimiento).toEqual(['La fecha de vencimiento es obligatoria'])
    expect(errores({ ...base, fechaVencimiento: '2027' }).fechaVencimiento).toEqual([
      'Formato: MM/AAAA o DD/MM/AAAA',
    ])
    expect(errores({ ...base, fechaVencimiento: '03/2027' })).toEqual({})
  })

  it('no acepta un vencimiento anterior al año de fabricación', () => {
    expect(errores({ ...base, fechaVencimiento: '12/2024' }).fechaVencimiento).toEqual([
      'El año de vencimiento no puede ser menor al año de fabricación',
    ])
  })

  it('sin vencimiento (agua destilada) no pide la fecha', () => {
    expect(errores({ ...base, sinVencimiento: true, fechaEsMuestreo: true })).toEqual({})
    expect(errores({ ...base, sinVencimiento: true, fechaVencimiento: 'cualquier cosa' })).toEqual({})
  })
})
