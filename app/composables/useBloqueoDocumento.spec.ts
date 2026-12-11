import { describe, it, expect } from 'vitest'
import { esAtajoBloqueado } from './useBloqueoDocumento'

const tecla = (key: string, mods: { ctrlKey?: boolean; metaKey?: boolean } = {}) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  ...mods,
})

describe('esAtajoBloqueado', () => {
  it('bloquea Ctrl+P y Ctrl+S', () => {
    expect(esAtajoBloqueado(tecla('p', { ctrlKey: true }))).toBe(true)
    expect(esAtajoBloqueado(tecla('s', { ctrlKey: true }))).toBe(true)
  })

  it('bloquea Cmd+P y Cmd+S (Mac)', () => {
    expect(esAtajoBloqueado(tecla('p', { metaKey: true }))).toBe(true)
    expect(esAtajoBloqueado(tecla('s', { metaKey: true }))).toBe(true)
  })

  it('bloquea también con Shift (la tecla llega en mayúscula)', () => {
    expect(esAtajoBloqueado(tecla('P', { ctrlKey: true }))).toBe(true)
    expect(esAtajoBloqueado(tecla('S', { metaKey: true }))).toBe(true)
  })

  it('deja pasar P y S sin modificador', () => {
    expect(esAtajoBloqueado(tecla('p'))).toBe(false)
    expect(esAtajoBloqueado(tecla('s'))).toBe(false)
  })

  it('deja pasar otros atajos (copiar, buscar, zoom)', () => {
    expect(esAtajoBloqueado(tecla('c', { ctrlKey: true }))).toBe(false)
    expect(esAtajoBloqueado(tecla('f', { ctrlKey: true }))).toBe(false)
    expect(esAtajoBloqueado(tecla('+', { ctrlKey: true }))).toBe(false)
  })
})
