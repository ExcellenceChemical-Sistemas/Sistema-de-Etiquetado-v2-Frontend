import { describe, expect, it } from 'vitest'
import { visorDeDocumento } from './visorDocumento'

describe('visorDeDocumento', () => {
  it('PDF siempre tiene visor', () => {
    expect(visorDeDocumento({ tipo: 'PDF', nombre: 'manual.pdf' })).toBe('pdf')
  })

  it('Word y Excel modernos tienen visor, sin importar mayúsculas', () => {
    expect(visorDeDocumento({ tipo: 'WORD', nombre: 'Procedimiento.DOCX' })).toBe('word')
    expect(visorDeDocumento({ tipo: 'EXCEL', nombre: 'indicador.xlsx' })).toBe('excel')
    expect(visorDeDocumento({ tipo: 'EXCEL', nombre: 'con macros.xlsm' })).toBe('excel')
  })

  it('los formatos viejos de Office y PowerPoint se descargan', () => {
    expect(visorDeDocumento({ tipo: 'WORD', nombre: 'viejo.doc' })).toBeNull()
    expect(visorDeDocumento({ tipo: 'EXCEL', nombre: 'viejo.xls' })).toBeNull()
    expect(visorDeDocumento({ tipo: 'POWERPOINT', nombre: 'presentacion.pptx' })).toBeNull()
    expect(visorDeDocumento({ tipo: 'EXCEL', nombre: 'sin-extension' })).toBeNull()
  })
})
