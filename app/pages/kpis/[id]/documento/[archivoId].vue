<!-- pages/kpis/[id]/documento/[archivoId].vue -->
<script setup lang="ts">
import { ArrowLeft, BookOpenCheck, CheckCheck, Loader2 } from "@lucide/vue";
import { toast } from "vue-sonner";
import Spinner from "~/components/ui/Spinner.vue";
import VisorPdf from "~/components/pdf/VisorPdf.vue";
import VisorWord from "~/components/documentos/VisorWord.vue";
import VisorExcel from "~/components/documentos/VisorExcel.vue";
import { visorDeDocumento } from "~/utils/visorDocumento";
import { useAccesoKpisIso } from '~/composables/useAccesoKpisIso'
import type { Archivo, NodoRuta } from '~/composables/useCarpetas'

const route = useRoute()
const carpetaId = computed(() => Number(route.params.id))
const archivoId = computed(() => Number(route.params.archivoId))

const { listarContenido, obtenerRuta } = useCarpetas()
const { obtenerUrl, obtenerUrlVistaPdf, obtenerContenidoPdf, confirmarLectura, pendientesLectura } = useArchivos()
const { cargar: cargarUsuarioActual } = useUsuarioActual()
const { puedeVerArchivo, puedeDescargarArchivo, esPdfIso } = useAccesoKpisIso()

const contenido = ref<Awaited<ReturnType<typeof listarContenido>> | null>(null)
const archivo = ref<Archivo | null>(null)
// Cadena de ancestros: la necesita useAccesoKpisIso para resolver Obsoleto
// heredado igual que lo hace el backend. Acá no se dibuja breadcrumb, se pide
// solo para eso.
const ruta = ref<NodoRuta[]>([])
const url = ref<string | null>(null)
/** Bytes del PDF (los PDF no usan URL firmada: ver obtenerContenidoPdf). */
const pdfDatos = shallowRef<ArrayBuffer | null>(null)
const cargando = ref(true)
const error = ref(false)
/**
 * 403 del backend: no hay acceso a esta carpeta/documento. Igual que en
 * pages/kpis/[id]/index.vue, va aparte de `error` porque no es red ni sesión
 * vencida y el mensaje genérico manda a investigar donde no hay nada.
 */
const denegado = ref(false)

const volverA = computed(() => `/kpis/${carpetaId.value}`)

async function cargar() {
  cargando.value = true
  error.value = false
  denegado.value = false
  url.value = null
  pdfDatos.value = null
  archivo.value = null
  ruta.value = []
  try {
    // el guard depende de usuarioActual, así que se pide en paralelo
    const [c, r] = await Promise.all([
      listarContenido(carpetaId.value),
      obtenerRuta(carpetaId.value),
      cargarUsuarioActual(),
    ])
    contenido.value = c
    ruta.value = r
    archivo.value = c.archivos.find((a) => a.id === archivoId.value) ?? null
  } catch (e: any) {
    // sin esto, un 401 o el backend caído dejaban cargando en true para
    // siempre y la pantalla se quedaba en el esqueleto, sin explicación
    console.error('Error cargando el documento:', e)
    // Entrar por URL a un documento sin permiso da 403 en el guard de la
    // carpeta, así que nunca llega a haber `archivo` y el chequeo local de
    // accesoOk no alcanza: hay que enterarse por el status.
    if (e?.response?.status === 403) {
      denegado.value = true
    } else {
      error.value = true
    }
    // nada de la carga anterior debe sobrevivir a una fallida
    contenido.value = null
    archivo.value = null
    ruta.value = []
    url.value = null
    pdfDatos.value = null
  } finally {
    cargando.value = false
  }
}

watch([carpetaId, archivoId], cargar, { immediate: true })

// --- Confirmación de lectura (documentos vigentes de ISO) ---
/** Este documento está entre los que el usuario tiene que leer y no confirmó. */
const porLeer = ref(false)
/** Recién confirmado en esta visita: se muestra "Leído" en vez del botón. */
const leido = ref(false)
const confirmando = ref(false)

watch(
  archivoId,
  async (id) => {
    porLeer.value = false
    leido.value = false
    try {
      const r = await pendientesLectura()
      porLeer.value = r.documentos.some((d) => d.id === id)
    } catch {
      // sin el aviso no se pierde nada: el documento se ve igual
    }
  },
  { immediate: true },
)

async function confirmar() {
  confirmando.value = true
  try {
    await confirmarLectura(archivoId.value)
    leido.value = true
    porLeer.value = false
    toast.success('Lectura confirmada')
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? 'No se pudo confirmar la lectura')
  } finally {
    confirmando.value = false
  }
}

// --- Guard: el mismo puedeVerArchivo que filtra la tabla en la carpeta ---
// Sin `!denegado`, un 403 (que deja `archivo` en null) caía acá y mostraba
// "Documento no encontrado", porque esta card va antes que la de sin acceso.
const noEncontrado = computed(
  () => !cargando.value && !denegado.value && !archivo.value,
)

/** Visor que corresponde (PDF, Word, Excel, PowerPoint) o null si solo se descarga. */
const visor = computed(() => (archivo.value ? visorDeDocumento(archivo.value) : null))

/** El PowerPoint también va por el visor de PDF: el backend lo convierte. */
const esPdf = computed(() => visor.value === 'pdf' || visor.value === 'powerpoint')
const esPowerPoint = computed(() => visor.value === 'powerpoint')

const tipoNoSoportado = computed(() => !!archivo.value && visor.value === null)

const accesoOk = computed(() => {
  if (!contenido.value || !archivo.value || tipoNoSoportado.value) return false
  const carpeta = contenido.value.carpeta
  if (!puedeVerArchivo(archivo.value, carpeta, ruta.value)) return false
  // Ver un Word, un Excel o un PowerPoint implica bajarle el contenido al navegador, así que exige lo mismo
  // que la tabla en la carpeta: puedeDescargar. El PDF va por el visor propio.
  return esPdfIso(archivo.value, carpeta) || puedeDescargarArchivo(archivo.value, carpeta, ruta.value)
})

/**
 * Fase 2 del visor: quien ve el PDF sin poder descargarlo tampoco debería
 * poder imprimirlo ni guardarlo desde el visor. Con puedeDescargar (o esAdmin)
 * el bloqueo no aporta nada: el archivo lo puede bajar igual.
 */
const bloquearVisor = computed(() => {
  if (!contenido.value || !archivo.value) return true
  return !puedeDescargarArchivo(archivo.value, contenido.value.carpeta, ruta.value)
})

// Dos caminos hasta el mismo cartel: el 403 del backend (deep-link, sin
// archivo) y el chequeo local sobre un archivo que sí llegó.
const sinAcceso = computed(
  () =>
    denegado.value ||
    (!cargando.value &&
      !!archivo.value &&
      !tipoNoSoportado.value &&
      !accesoOk.value),
)

/**
 * La URL firmada (o los bytes del PDF) se pide recién cuando el guard da OK — entrar por URL sin
 * acceso no llega ni a generarla. Va en un watch y no dentro de cargar()
 * porque usuarioActual puede resolver después, y ahí el acceso pasa de false
 * a true sin que cambien los params.
 */
watch(
  accesoOk,
  async (ok) => {
    if (!ok || url.value || pdfDatos.value) return
    try {
      // PDF: bytes con la sesión, sin URL firmada (quien solo puede ver no recibe
      // un enlace reutilizable). PowerPoint (vista PDF), Word y Excel exigen
      // puedeDescargar, así que siguen con su URL.
      if (visor.value === 'pdf') pdfDatos.value = await obtenerContenidoPdf(archivoId.value)
      else if (esPowerPoint.value) url.value = await obtenerUrlVistaPdf(archivoId.value)
      else url.value = await obtenerUrl(archivoId.value, 'ver')
    } catch (e: any) {
      // mismo motivo que en cargar(): si esto falla sin atajar, el visor se
      // queda con el spinner puesto y sin manera de reintentar
      console.error('Error obteniendo la URL del documento:', e)
      // El backend revalida el archivo por su cuenta (regla por tipo en ISO,
      // regla dura de PDFs): si él dice 403, es falta de permiso, no red.
      if (e?.response?.status === 403) {
        denegado.value = true
      } else {
        error.value = true
      }
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3 p-4 lg:p-6">
    <div class="flex shrink-0 items-center gap-3">
      <Button variant="ghost" size="icon" title="Volver" aria-label="Volver" as-child>
        <NuxtLink :to="volverA">
          <ArrowLeft class="h-4 w-4" />
        </NuxtLink>
      </Button>
      <h1 class="min-w-0 flex-1 truncate pr-2 text-lg font-semibold">
        {{ archivo?.nombre ?? "Documento" }}
      </h1>
      <Button
        v-if="porLeer && accesoOk"
        size="sm"
        class="shrink-0"
        :disabled="confirmando"
        @click="confirmar"
      >
        <Loader2 v-if="confirmando" class="h-4 w-4 animate-spin" />
        <BookOpenCheck v-else class="h-4 w-4" />
        Confirmar lectura
      </Button>
      <span
        v-else-if="leido"
        class="inline-flex shrink-0 items-center gap-1 text-sm text-emerald-800 dark:text-emerald-300"
      >
        <CheckCheck class="h-4 w-4" />
        Leído
      </span>
    </div>

    <Separator class="shrink-0" />

    <div v-if="cargando" class="flex flex-1 items-center justify-center">
      <Spinner class="h-6 w-6" />
    </div>

    <Card
      v-else-if="error"
      class="shrink-0 border-destructive/40 bg-destructive/5"
    >
      <CardHeader>
        <CardTitle class="text-base text-destructive">
          No se pudo cargar el documento
        </CardTitle>
        <CardDescription>
          Revisá tu conexión y volvé a intentar. Si el problema sigue, puede que
          tu sesión haya expirado.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" size="sm" @click="cargar()">
          Reintentar
        </Button>
      </CardContent>
    </Card>

    <Card
      v-else-if="noEncontrado"
      class="shrink-0 border-destructive/40 bg-destructive/5"
    >
      <CardHeader>
        <CardTitle class="text-base text-destructive">
          Documento no encontrado
        </CardTitle>
        <CardDescription>
          El documento no existe o fue eliminado de esta carpeta.
        </CardDescription>
      </CardHeader>
    </Card>

    <Card v-else-if="tipoNoSoportado" class="shrink-0">
      <CardHeader>
        <CardTitle class="text-base">Este documento no se ve acá</CardTitle>
        <CardDescription>
          Los formatos viejos de Word y Excel (.doc, .xls) no se pueden ver en
          línea: se descargan desde la carpeta.
        </CardDescription>
      </CardHeader>
    </Card>

    <Card
      v-else-if="sinAcceso"
      class="shrink-0 border-destructive/40 bg-destructive/5"
    >
      <CardHeader>
        <CardTitle class="text-base text-destructive">Sin acceso</CardTitle>
        <CardDescription>
          No tienes acceso a este documento. Si creés que es un error, pedile al
          administrador que revise tus accesos de KPIs / ISO.
        </CardDescription>
      </CardHeader>
    </Card>

    <div
      v-else
      class="min-h-0 flex-1 overflow-hidden rounded-md border border-border"
    >
      <div
        v-if="!url && !pdfDatos"
        class="flex h-full flex-col items-center justify-center gap-3 px-4 text-center"
      >
        <Spinner class="h-6 w-6" />
        <p v-if="esPowerPoint" class="text-sm text-muted-foreground">
          Preparando la presentación… La primera vez que se abre puede tardar hasta un minuto.
        </p>
      </div>
      <VisorPdf v-else-if="esPdf" :fuente="pdfDatos ?? url" :bloquear="bloquearVisor" />
      <VisorExcel v-else-if="visor === 'excel'" :url="url" />
      <VisorWord v-else :url="url" />
    </div>
  </div>
</template>
