import { ref } from 'vue'
import { arrastreTraeArchivos } from '~/utils/archivosArrastrados'

/**
 * Manejadores para soltar archivos arrastrados desde el explorador sobre un
 * elemento. `arrastrando` sirve para resaltar la zona mientras el archivo está
 * encima. El contador evita el parpadeo de dragenter/dragleave al pasar por
 * elementos hijos.
 */
export function useZonaArrastre(
  alSoltar: (archivos: File[]) => void,
  habilitada: () => boolean = () => true,
) {
  const arrastrando = ref(false)
  let profundidad = 0

  function onDragenter(e: DragEvent) {
    if (!habilitada() || !arrastreTraeArchivos(e.dataTransfer?.types)) return
    e.preventDefault()
    profundidad++
    arrastrando.value = true
  }

  function onDragover(e: DragEvent) {
    if (!habilitada() || !arrastreTraeArchivos(e.dataTransfer?.types)) return
    e.preventDefault()
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
  }

  function onDragleave() {
    if (!arrastrando.value) return
    profundidad = Math.max(0, profundidad - 1)
    if (profundidad === 0) arrastrando.value = false
  }

  function onDrop(e: DragEvent) {
    profundidad = 0
    arrastrando.value = false
    if (!habilitada() || !arrastreTraeArchivos(e.dataTransfer?.types)) return
    e.preventDefault()
    const archivos = Array.from(e.dataTransfer?.files ?? [])
    if (archivos.length) alSoltar(archivos)
  }

  return {
    arrastrando,
    manejadores: {
      dragenter: onDragenter,
      dragover: onDragover,
      dragleave: onDragleave,
      drop: onDrop,
    },
  }
}
