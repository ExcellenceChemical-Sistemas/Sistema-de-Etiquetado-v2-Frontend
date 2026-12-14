import { describe, it, expect } from 'vitest'
import { nextTick, ref } from 'vue'
import { useUsuariosListado } from './useUsuariosListado'

const usuarios = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i, nombre: `Usuario ${i + 1}` }))

describe('useUsuariosListado', () => {
  it('pagina de a 10', () => {
    const l = useUsuariosListado(ref(usuarios(23)))
    expect(l.totalPages.value).toBe(3)
    expect(l.paginados.value).toHaveLength(10)
    l.page.value = 3
    expect(l.paginados.value.map((u) => u.nombre)).toEqual(['Usuario 21', 'Usuario 22', 'Usuario 23'])
  })

  it('busca por nombre sin importar tildes ni mayúsculas y vuelve a la página 1', async () => {
    const lista = ref([...usuarios(15), { id: 99, nombre: 'Jhéremy' }])
    const l = useUsuariosListado(lista)
    l.page.value = 2
    l.search.value = 'JHEREMY'
    await nextTick()
    expect(l.page.value).toBe(1)
    expect(l.filtrados.value.map((u) => u.nombre)).toEqual(['Jhéremy'])
  })

  it('si la página queda fuera de rango se corrige sola', async () => {
    const lista = ref(usuarios(11))
    const l = useUsuariosListado(lista)
    l.page.value = 2
    lista.value = lista.value.slice(0, 10)
    await nextTick()
    expect(l.page.value).toBe(1)
  })
})
