import { describe, expect, it } from 'vitest'
import { contarPorTipo, etiquetaTipo, filtrarDocumentos, type DocumentoListaMaestra } from './listaMaestra'

const doc = (id: number, nombre: string, tipo: DocumentoListaMaestra['tipo']): DocumentoListaMaestra => ({
  id,
  nombre,
  tipo,
  fechaSubida: '2026-03-01T15:00:00.000Z',
  subidoPor: 'Ana',
})

const docs = [
  doc(1, 'PR-01 Revisión por la dirección.pdf', 'PDF'),
  doc(2, 'FO-02 Registro de capacitación.xlsx', 'EXCEL'),
  doc(3, 'PR-03 Compras.docx', 'WORD'),
]

describe('filtrarDocumentos', () => {
  it('sin filtros devuelve todo', () => {
    expect(filtrarDocumentos(docs, '')).toHaveLength(3)
  })

  it('busca sin importar mayúsculas ni tildes', () => {
    expect(filtrarDocumentos(docs, 'revision').map((d) => d.id)).toEqual([1])
    expect(filtrarDocumentos(docs, '  pr-0 ').map((d) => d.id)).toEqual([1, 3])
  })

  it('filtra por tipo y combina con la búsqueda', () => {
    expect(filtrarDocumentos(docs, '', 'EXCEL').map((d) => d.id)).toEqual([2])
    expect(filtrarDocumentos(docs, 'pr', 'WORD').map((d) => d.id)).toEqual([3])
  })
})

describe('contarPorTipo y etiquetaTipo', () => {
  it('cuenta cada tipo, también los que no hay', () => {
    expect(contarPorTipo(docs)).toEqual({ PDF: 1, WORD: 1, EXCEL: 1, POWERPOINT: 0 })
  })

  it('etiqueta legible, y el valor tal cual si no lo conoce', () => {
    expect(etiquetaTipo('POWERPOINT')).toBe('PowerPoint')
    expect(etiquetaTipo('RAR')).toBe('RAR')
  })
})
