import { describe, expect, it } from 'vitest'
import {
  esRaizIso,
  etiquetaMotivoObsoleto,
  filtrarPorNombre,
  problemaPasoObsoleto,
} from './obsoleto'

describe('problemaPasoObsoleto', () => {
  it('pide un motivo', () => {
    expect(problemaPasoObsoleto(null, '')).toBe('Elegí el motivo')
  })

  it('un motivo conocido no necesita aclaración', () => {
    expect(problemaPasoObsoleto('NUEVA_VERSION', '')).toBeNull()
  })

  it('OTRO exige aclaración, y los espacios no cuentan', () => {
    expect(problemaPasoObsoleto('OTRO', '   ')).not.toBeNull()
    expect(problemaPasoObsoleto('OTRO', 'Pedido de auditoría')).toBeNull()
  })

  it('limita la aclaración a 300 caracteres', () => {
    expect(problemaPasoObsoleto('FUSIONADO', 'x'.repeat(301))).not.toBeNull()
    expect(problemaPasoObsoleto('FUSIONADO', 'x'.repeat(300))).toBeNull()
  })
})

describe('esRaizIso', () => {
  it('solo la raíz de ISO de un año', () => {
    expect(esRaizIso({ modulo: 'ISO', tipo: 'ANIO' })).toBe(true)
    expect(esRaizIso({ modulo: 'ISO', tipo: 'OBSOLETO' })).toBe(false)
    expect(esRaizIso({ modulo: 'KPIS', tipo: 'ANIO' })).toBe(false)
  })
})

describe('etiquetaMotivoObsoleto', () => {
  it('traduce el motivo y usa un guion si no hay', () => {
    expect(etiquetaMotivoObsoleto('CAMBIO_CODIGO')).toBe('Cambio de código')
    expect(etiquetaMotivoObsoleto(null)).toBe('—')
  })
})

describe('filtrarPorNombre', () => {
  const archivos = [{ nombre: 'Procedimiento de Compras v1.pdf' }, { nombre: 'Política de calidad.pdf' }]

  it('sin búsqueda devuelve todo', () => {
    expect(filtrarPorNombre(archivos, '  ')).toHaveLength(2)
  })

  it('ignora mayúsculas y tildes', () => {
    expect(filtrarPorNombre(archivos, 'politica').map((a) => a.nombre)).toEqual(['Política de calidad.pdf'])
    expect(filtrarPorNombre(archivos, 'COMPRAS')).toHaveLength(1)
  })
})
