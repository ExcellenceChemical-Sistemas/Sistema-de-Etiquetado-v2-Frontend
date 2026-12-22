import { describe, expect, it } from 'vitest'
import {
  contarPorEstadoRevision,
  contarPorTipo,
  etiquetaTipo,
  filtrarDocumentos,
  ordenarPorRevision,
  textoLectura,
  contarConLecturaPendiente,
  type DocumentoListaMaestra,
  type DocumentoVigente,
} from './listaMaestra'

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

describe('revisión anual', () => {
  const v = (id: number, estadoRevision: DocumentoVigente['estadoRevision'], proximaRevision: string): DocumentoVigente => ({
    ...doc(id, `D${id}.pdf`, 'PDF'),
    ultimaRevisionEn: null,
    ultimaRevisionPorNombre: null,
    proximaRevision,
    estadoRevision,
    lectura: { requeridos: 0, confirmados: 0, pendientes: [], confirmaciones: [] },
  })
  const lista = [
    v(1, 'AL_DIA', '2027-06-01T00:00:00.000Z'),
    v(2, 'VENCIDA', '2026-11-01T00:00:00.000Z'),
    v(3, 'POR_VENCER', '2027-01-10T00:00:00.000Z'),
    v(4, 'VENCIDA', '2026-10-01T00:00:00.000Z'),
  ]

  it('ordena vencidas primero, y dentro de cada estado la que vence antes', () => {
    expect(ordenarPorRevision(lista).map((d) => d.id)).toEqual([4, 2, 3, 1])
  })

  it('cuenta por estado', () => {
    expect(contarPorEstadoRevision(lista)).toEqual({ VENCIDA: 2, POR_VENCER: 1, AL_DIA: 1 })
  })
})

describe('confirmación de lectura', () => {
  const lectura = (requeridos: number, pendientes: string[]) => ({
    requeridos,
    confirmados: requeridos - pendientes.length,
    pendientes: pendientes.map((nombre, i) => ({ id: i + 1, nombre })),
    confirmaciones: [],
  })

  it('texto "N de M", o guion si nadie lo tiene que leer', () => {
    expect(textoLectura(lectura(5, ['Ana', 'Beto']))).toBe('3 de 5')
    expect(textoLectura(lectura(0, []))).toBe('—')
  })

  it('cuenta los documentos que alguien todavía no leyó', () => {
    const base = { ...doc(1, 'A.pdf', 'PDF'), ultimaRevisionEn: null, ultimaRevisionPorNombre: null, proximaRevision: '2027-01-01', estadoRevision: 'AL_DIA' as const }
    const docsL: DocumentoVigente[] = [
      { ...base, id: 1, lectura: lectura(3, ['Ana']) },
      { ...base, id: 2, lectura: lectura(3, []) },
      { ...base, id: 3, lectura: lectura(0, []) },
    ]
    expect(contarConLecturaPendiente(docsL)).toBe(1)
  })
})
