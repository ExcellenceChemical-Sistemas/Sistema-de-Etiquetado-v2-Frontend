import { computed, ref, watch, type Ref } from 'vue'

const PAGE_SIZE = 10

/** Búsqueda por nombre + paginación de la lista de usuarios, en memoria. */
export function useUsuariosListado<T extends { nombre: string }>(usuarios: Ref<T[]>) {
  const search = ref('')
  const page = ref(1)

  const normalizar = (s: string) =>
    s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

  const filtrados = computed(() => {
    const q = normalizar(search.value)
    if (!q) return usuarios.value
    return usuarios.value.filter((u) => normalizar(u.nombre).includes(q))
  })

  watch(search, () => {
    page.value = 1
  })

  const totalPages = computed(() => Math.max(1, Math.ceil(filtrados.value.length / PAGE_SIZE)))

  watch(totalPages, (tp) => {
    if (page.value > tp) page.value = tp
  })

  const paginados = computed(() => {
    const start = (page.value - 1) * PAGE_SIZE
    return filtrados.value.slice(start, start + PAGE_SIZE)
  })

  return { search, page, totalPages, filtrados, paginados, PAGE_SIZE }
}
