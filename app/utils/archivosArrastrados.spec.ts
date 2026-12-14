import { describe, it, expect } from 'vitest'
import {
  arrastreTraeArchivos,
  extensionDe,
  validarArchivos,
  EXTENSIONES_DOCUMENTO_KPIS,
  EXTENSIONES_PDF,
} from './archivosArrastrados'

const MB = 1024 * 1024
const f = (name: string, size = 1000) => ({ name, size })

describe('extensionDe', () => {
  it('devuelve la extensión en minúscula', () => {
    expect(extensionDe('Informe.PDF')).toBe('.pdf')
    expect(extensionDe('a.b.pptx')).toBe('.pptx')
  })
  it('sin extensión o archivo oculto devuelve vacío', () => {
    expect(extensionDe('LEEME')).toBe('')
    expect(extensionDe('.env')).toBe('')
  })
})

describe('validarArchivos', () => {
  it('acepta los tipos de KPIs y rechaza el resto con motivo', () => {
    const r = validarArchivos([f('a.pdf'), f('b.xlsx'), f('c.PPTX'), f('foto.png')], {
      extensiones: EXTENSIONES_DOCUMENTO_KPIS,
    })
    expect(r.aceptados.map((a) => a.name)).toEqual(['a.pdf', 'b.xlsx', 'c.PPTX'])
    expect(r.rechazados).toEqual([{ nombre: 'foto.png', motivo: 'tipo de archivo no permitido' }])
  })

  it('rechaza archivos de más de 10MB y vacíos', () => {
    const r = validarArchivos([f('grande.pdf', 10 * MB + 1), f('justo.pdf', 10 * MB), f('vacio.pdf', 0)], {
      extensiones: EXTENSIONES_PDF,
    })
    expect(r.aceptados.map((a) => a.name)).toEqual(['justo.pdf'])
    expect(r.rechazados).toEqual([
      { nombre: 'grande.pdf', motivo: 'supera los 10MB' },
      { nombre: 'vacio.pdf', motivo: 'está vacío' },
    ])
  })

  it('para un PDF solo, un Word no pasa', () => {
    expect(validarArchivos([f('coa.docx')], { extensiones: EXTENSIONES_PDF }).aceptados).toEqual([])
  })
})

describe('arrastreTraeArchivos', () => {
  it('solo es verdadero si el arrastre trae archivos', () => {
    expect(arrastreTraeArchivos(['Files'])).toBe(true)
    expect(arrastreTraeArchivos(['text/plain', 'text/uri-list'])).toBe(false)
    expect(arrastreTraeArchivos(undefined)).toBe(false)
  })
})
