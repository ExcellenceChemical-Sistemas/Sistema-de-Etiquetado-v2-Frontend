<!-- pages/kpis/[id].vue -->
<script setup lang="ts">
import {
  Folder,
  FileText,
  FileSpreadsheet,
  Presentation,
  Eye,
  Download,
  Trash2,
  Upload,
  ChevronRight,
  Archive,
  Search,
  BookOpenCheck,
} from "@lucide/vue";
import Spinner from "~/components/ui/Spinner.vue";
import { useAccesoKpisIso } from '~/composables/useAccesoKpisIso'
import type { Archivo, NodoRuta, TipoArchivoDocumento } from '~/composables/useCarpetas'
import { visorDeDocumento } from '~/utils/visorDocumento'
import { carpetaAceptaDocumentos } from '~/utils/carpetaAceptaDocumentos'
import { toast } from 'vue-sonner'
import PasarObsoletoDialog from '~/components/kpis/PasarObsoletoDialog.vue'
import { etiquetaMotivoObsoleto, filtrarPorNombre } from '~/utils/obsoleto'
import { useZonaArrastre } from '~/composables/useZonaArrastre'
import {
  EXTENSIONES_DOCUMENTO_KPIS,
  validarArchivos,
} from '~/utils/archivosArrastrados'

const route = useRoute()
const carpetaId = computed(() => Number(route.params.id))

const { listarContenido, obtenerRuta } = useCarpetas()
const { subir, eliminar, obtenerUrl, confirmarLectura, pendientesLectura } = useArchivos()
const {
  puedeVerCarpeta,
  puedeAdjuntarEnCarpeta,
  puedeVerArchivo,
  puedeDescargarArchivo,
  puedeEliminarArchivo,
  puedePasarAObsoleto,
  esPdfIso,
} = useAccesoKpisIso()

const contenido = ref<Awaited<ReturnType<typeof listarContenido>> | null>(null)
// `ruta` es a la vez el breadcrumb y la cadena de ancestros que necesita
// useAccesoKpisIso para detectar Obsoleto heredado (ya incluye la carpeta
// actual como último elemento, igual que obtenerCadena() en el backend).
const ruta = ref<NodoRuta[]>([])
const cargando = ref(true)
const error = ref(false)
/**
 * 403 del backend: el usuario no tiene acceso a esta carpeta. Va separado de
 * `error` porque no es una falla de red ni una sesión vencida, y el mensaje
 * genérico ("revisá tu conexión") manda a investigar donde no hay nada.
 */
const denegado = ref(false)
const subiendo = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

async function cargar() {
  cargando.value = true
  error.value = false
  denegado.value = false
  try {
    const [c, r] = await Promise.all([
      listarContenido(carpetaId.value),
      obtenerRuta(carpetaId.value),
    ])
    contenido.value = c
    ruta.value = r
  } catch (e: any) {
    // sin esto, un 401 o el backend caído dejaban cargando en true para
    // siempre y la pantalla se quedaba en el esqueleto, sin explicación
    console.error('Error cargando la carpeta:', e)
    // Entrar por URL a una carpeta sin permiso da 403 en el guard, así que
    // nunca llega a haber `contenido` y el chequeo local de sinAcceso no
    // alcanza: hay que enterarse por el status.
    if (e?.response?.status === 403) {
      denegado.value = true
    } else {
      error.value = true
    }
    // el contenido de la carpeta anterior no debe sobrevivir a una carga fallida
    contenido.value = null
    ruta.value = []
  } finally {
    cargando.value = false
  }
}

watch(carpetaId, cargar, { immediate: true })

// --- Confirmación de lectura ---
// Ids de los documentos de esta carpeta que el usuario tiene que leer y no
// confirmó. Solo aplica en la carpeta ISO del año más nuevo (raizId).
const porLeer = ref<Set<number>>(new Set())
async function cargarPorLeer() {
  try {
    const r = await pendientesLectura()
    porLeer.value =
      r.raizId === carpetaId.value ? new Set(r.documentos.map((d) => d.id)) : new Set()
  } catch {
    porLeer.value = new Set()
  }
}
watch(carpetaId, cargarPorLeer, { immediate: true })

/**
 * Lo que no se ve en el sistema (.doc/.xls viejos) se descarga, así que no pasa
 * por el visor, donde está el botón: se confirma desde la fila.
 */
async function confirmarDesdeFila(archivo: Archivo) {
  try {
    await confirmarLectura(archivo.id)
    porLeer.value = new Set([...porLeer.value].filter((id) => id !== archivo.id))
    toast.success('Lectura confirmada')
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? 'No se pudo confirmar la lectura')
  }
}

// --- Permisos derivados de la carpeta actual ---
// Dos caminos hasta el mismo cartel: el 403 del backend (deep-link, sin
// contenido) y el chequeo local sobre una carpeta que sí llegó.
const sinAcceso = computed(
  () =>
    denegado.value ||
    (contenido.value ? !puedeVerCarpeta(contenido.value.carpeta, ruta.value) : false),
)

// Además del permiso, la carpeta tiene que ser de las que guardan documentos
// (RI/DS en KPIs): en las que solo agrupan subcarpetas no se ofrece subir, para
// no dejar un archivo ahí por error. El backend aplica la misma regla.
const puedeSubirAqui = computed(() =>
  contenido.value
    ? carpetaAceptaDocumentos(contenido.value.carpeta) &&
      puedeAdjuntarEnCarpeta(contenido.value.carpeta, ruta.value)
    : false
)

// La cadena de una subcarpeta es exactamente `ruta`: los ancestros de la
// carpeta actual más ella misma.
//
// El backend las devuelve en orden alfabético de `nombre`, así que "10.OCTUBRE"
// queda antes que "2.FEBRERO" (compara texto, no número). Como todas las
// carpetas del seed arrancan con "N." (procesos, meses, trimestres, etc.),
// ordenamos acá por ese prefijo numérico; lo que no tenga uno cae al final,
// alfabético entre sí.
function prefijoNumerico(nombre: string): number | null {
  const m = nombre.match(/^(\d+)\./)
  return m ? Number(m[1]) : null
}

function compararPorPrefijo(a: { nombre: string }, b: { nombre: string }): number {
  const na = prefijoNumerico(a.nombre)
  const nb = prefijoNumerico(b.nombre)
  if (na !== null && nb !== null) return na - nb
  if (na !== null) return -1
  if (nb !== null) return 1
  return a.nombre.localeCompare(b.nombre)
}

const subcarpetasVisibles = computed(() =>
  (contenido.value?.subcarpetas.filter((c) => puedeVerCarpeta(c, ruta.value)) ?? [])
    .slice()
    .sort(compararPorPrefijo)
)

/**
 * Defensa en profundidad: el backend ya debería no devolver estos archivos en
 * GET /carpetas/:id, pero si los devuelve no mostramos ni el nombre.
 */
const archivosVisibles = computed(() => {
  if (!contenido.value) return []
  const carpeta = contenido.value.carpeta
  return contenido.value.archivos.filter((a) => puedeVerArchivo(a, carpeta, ruta.value))
})

/**
 * PDF, Word (.docx), Excel (.xlsx) y PowerPoint (el backend lo convierte a PDF)
 * tienen visor propio; Word y Excel en formato viejo (.doc/.xls) se descargan.
 */
function tieneVisor(archivo: Archivo) {
  return visorDeDocumento(archivo) !== null
}

/**
 * Lo que no tiene visor solo se puede abrir descargándolo, así que ahí "ver" y
 * "descargar" son la misma acción y hacen falta los dos flags. Word, Excel y
 * PowerPoint tienen visor, pero igual le bajan el contenido al navegador, así que mantienen
 * el requisito de puedeDescargar. Solo el PDF de ISO queda exento.
 */
function puedeAbrirArchivo(archivo: Archivo) {
  if (!contenido.value) return false
  const carpeta = contenido.value.carpeta
  if (!puedeVerArchivo(archivo, carpeta, ruta.value)) return false
  return esPdfIso(archivo, carpeta) || puedeDescargarArchivo(archivo, carpeta, ruta.value)
}

// --- Obsoleto ---
// La carpeta Obsoleto se lee como historial: columnas de motivo, quién y cuándo,
// lo último arriba (así lo ordena el backend) y búsqueda por nombre.
const esCarpetaObsoleto = computed(() => contenido.value?.carpeta.tipo === 'OBSOLETO')
const busqueda = ref('')
watch(carpetaId, () => { busqueda.value = '' })

const archivosMostrados = computed(() =>
  esCarpetaObsoleto.value ? filtrarPorNombre(archivosVisibles.value, busqueda.value) : archivosVisibles.value,
)

const dialogoObsoleto = ref(false)
const archivoParaObsoleto = ref<Archivo | null>(null)

function pedirPasoObsoleto(archivo: Archivo) {
  archivoParaObsoleto.value = archivo
  dialogoObsoleto.value = true
}

function puedeMoverAObsoleto(archivo: Archivo) {
  return contenido.value ? puedePasarAObsoleto(archivo, contenido.value.carpeta, ruta.value) : false
}

const vacia = computed(
  () => !subcarpetasVisibles.value.length && !archivosVisibles.value.length,
)

// --- Presentación de archivos ---
const TIPO_LABEL: Record<TipoArchivoDocumento, string> = {
  PDF: 'PDF',
  WORD: 'Word',
  EXCEL: 'Excel',
  POWERPOINT: 'PowerPoint',
}

const TIPO_ICONO = {
  PDF: FileText,
  WORD: FileText,
  EXCEL: FileSpreadsheet,
  POWERPOINT: Presentation,
}

function formatFecha(fecha?: string | null): string {
  if (!fecha) return '—'
  return new Date(fecha).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

const progresoSubida = ref('')

// Se pueden elegir o arrastrar varios a la vez: se suben de a uno, y si uno
// falla los demás siguen.
async function subirArchivos(archivos: File[]) {
  if (subiendo.value || !archivos.length) return
  const { aceptados, rechazados } = validarArchivos(archivos, {
    extensiones: EXTENSIONES_DOCUMENTO_KPIS,
  })
  for (const r of rechazados) toast.error(`${r.nombre}: ${r.motivo}`)
  if (!aceptados.length) return

  subiendo.value = true
  let subidos = 0
  try {
    for (const [i, file] of aceptados.entries()) {
      progresoSubida.value =
        aceptados.length > 1 ? `Subiendo ${i + 1} de ${aceptados.length}…` : 'Subiendo…'
      try {
        await subir(carpetaId.value, file)
        subidos++
      } catch (e: any) {
        toast.error(`${file.name}: ${e?.response?.data?.message ?? 'no se pudo subir'}`)
      }
    }
    if (subidos) {
      toast.success(subidos === 1 ? 'Documento subido' : `${subidos} documentos subidos`)
      await cargar()
    }
  } finally {
    subiendo.value = false
    progresoSubida.value = ''
    if (fileInput.value) fileInput.value.value = ''
  }
}

function onFileSelected(e: Event) {
  subirArchivos(Array.from((e.target as HTMLInputElement).files ?? []))
}

const { arrastrando, manejadores: arrastre } = useZonaArrastre(
  subirArchivos,
  () => puedeSubirAqui.value && !subiendo.value,
)

async function verArchivo(archivo: Archivo) {
  if (!contenido.value) return
  const carpeta = contenido.value.carpeta
  if (!puedeVerArchivo(archivo, carpeta, ruta.value)) return

  // Sin visor (Word/Excel en formato viejo): descarga directa.
  if (!tieneVisor(archivo)) {
    if (!puedeDescargarArchivo(archivo, carpeta, ruta.value)) return
    const url = await obtenerUrl(archivo.id)
    window.open(url, '_blank')
    return
  }

  // Acá llegan PDF, Word, Excel y PowerPoint. Solo el PDF de ISO está exento: el visor
  // propio lo pide a /archivos/:id/contenido, que lo abre con solo puedeVer. Todo lo demás (Office de cualquier módulo, y el
  // PDF que vive en una carpeta KPIS) le baja los bytes al navegador igual que
  // una descarga, así que exige puedeDescargar — mismo criterio que el backend.
  if (!esPdfIso(archivo, carpeta) && !puedeDescargarArchivo(archivo, carpeta, ruta.value)) return

  // Visor propio en pantalla completa, sin controles nativos de
  // imprimir/descargar. La ruta revalida el acceso por su cuenta.
  navigateTo(`/kpis/${carpetaId.value}/documento/${archivo.id}`)
}

async function eliminarArchivo(archivoId: number) {
  if (!confirm('¿Eliminar este documento?')) return
  await eliminar(archivoId)
  await cargar()
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-4 p-4 lg:p-6">
    <!-- Breadcrumb -->
    <nav
      class="flex shrink-0 flex-wrap items-center gap-1.5 text-sm text-muted-foreground"
    >
      <NuxtLink to="/kpis" class="hover:text-foreground hover:underline">
        Raíz
      </NuxtLink>
      <template v-for="(paso, i) in ruta" :key="paso.id">
        <ChevronRight class="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
        <NuxtLink
          :to="`/kpis/${paso.id}`"
          class="hover:underline"
          :class="
            i === ruta.length - 1
              ? 'text-foreground font-medium'
              : 'hover:text-foreground'
          "
        >
          {{ paso.nombre }}
        </NuxtLink>
      </template>
    </nav>

    <Separator class="shrink-0" />

    <!-- Cargando -->
    <div v-if="cargando" class="space-y-4">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
        <Card v-for="n in 3" :key="n">
          <CardHeader>
            <div class="flex items-center gap-3">
              <Skeleton class="h-8 w-8 rounded-md" />
              <Skeleton class="h-4 w-32" />
            </div>
          </CardHeader>
        </Card>
      </div>
      <div class="rounded-md border border-border">
        <Table>
          <TableBody>
            <TableRow v-for="n in 3" :key="n">
              <TableCell><Skeleton class="h-4 w-64" /></TableCell>
              <TableCell><Skeleton class="h-4 w-20" /></TableCell>
              <TableCell><Skeleton class="h-4 w-24" /></TableCell>
              <TableCell class="text-right">
                <Skeleton class="ml-auto h-4 w-12" />
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>

    <!-- Error de carga -->
    <Card
      v-else-if="error"
      class="shrink-0 border-destructive/40 bg-destructive/5"
    >
      <CardHeader>
        <CardTitle class="text-base text-destructive">
          No se pudo cargar la carpeta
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

    <!-- Sin acceso -->
    <Card v-else-if="sinAcceso" class="border-destructive/40 bg-destructive/5">
      <CardHeader>
        <CardTitle class="text-base text-destructive">Sin acceso</CardTitle>
        <CardDescription>
          No tienes acceso a esta carpeta. Si creés que es un error, pedile al
          administrador que revise tus accesos de KPIs / ISO.
        </CardDescription>
      </CardHeader>
    </Card>

    <template v-else-if="contenido">
      <!-- Subir documento: solo si puede adjuntar en esta carpeta -->
      <Card v-if="puedeSubirAqui" class="shrink-0">
        <CardHeader class="pb-3">
          <CardTitle class="flex items-center gap-2 text-base">
            <Upload class="h-4 w-4 text-muted-foreground" />
            Subir documento
          </CardTitle>
          <CardDescription>
            PDF, Word, Excel o PowerPoint, hasta 10MB cada uno. Podés elegir o arrastrar varios a la vez.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <label
            class="flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-6 text-center text-sm transition-colors"
            :class="[
              arrastrando
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:border-primary hover:text-primary',
              subiendo ? 'pointer-events-none opacity-60' : 'cursor-pointer',
            ]"
            v-on="arrastre"
          >
            <template v-if="subiendo">
              <Spinner class="h-5 w-5" />
              <span>{{ progresoSubida }}</span>
            </template>
            <template v-else>
              <Upload class="h-5 w-5" />
              <span>
                {{ arrastrando ? 'Soltá los archivos para subirlos' : 'Arrastrá los archivos aquí o hacé clic para elegirlos' }}
              </span>
            </template>
            <input
              ref="fileInput"
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
              :disabled="subiendo"
              class="sr-only"
              @change="onFileSelected"
            />
          </label>
        </CardContent>
      </Card>

      <!-- Carpeta vacía -->
      <Card v-if="vacia" class="shrink-0">
        <CardHeader>
          <CardDescription>Carpeta vacía.</CardDescription>
        </CardHeader>
      </Card>

      <!-- Subcarpetas -->
      <div
        v-if="subcarpetasVisibles.length"
        class="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3"
      >
        <NuxtLink
          v-for="sub in subcarpetasVisibles"
          :key="sub.id"
          :to="`/kpis/${sub.id}`"
          class="group"
        >
          <Card
            class="h-full transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <CardHeader class="py-4">
              <!--
                min-w-0 es lo que hace que el título pueda encogerse dentro del
                flex: sin esto, un nombre largo (los procesos y ISO tienen
                nombres de hasta 40+ caracteres) empuja la tarjeta más allá de
                la columna del grid y termina rompiendo el layout con scroll
                horizontal. line-clamp-2 en vez de truncate porque son nombres
                que hay que poder distinguir entre sí (COMERCIAL vs. CALIDAD vs.
                DIRECCIÓN Y PLANEAMIENTO): cortarlos con "…" a mitad de palabra
                los hace ilegibles.
              -->
              <div class="flex items-start gap-3 min-w-0">
                <div class="shrink-0 rounded-md bg-primary/10 p-1.5">
                  <Folder class="h-4 w-4 text-primary" />
                </div>
                <CardTitle class="min-w-0 line-clamp-2 text-sm font-medium leading-snug">
                  {{ sub.nombre }}
                </CardTitle>
              </div>
            </CardHeader>
          </Card>
        </NuxtLink>
      </div>

      <!-- Búsqueda en Obsoleto -->
      <div v-if="esCarpetaObsoleto && archivosVisibles.length" class="relative shrink-0 sm:max-w-sm">
        <Search class="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          v-model="busqueda"
          type="search"
          placeholder="Buscar por nombre"
          aria-label="Buscar documento obsoleto por nombre"
          class="pl-8"
        />
      </div>
      <p
        v-if="esCarpetaObsoleto && archivosVisibles.length && !archivosMostrados.length"
        class="shrink-0 text-sm text-muted-foreground"
      >
        Ningún documento coincide con «{{ busqueda }}».
      </p>

      <!-- Archivos -->
      <ScrollArea
        v-if="archivosMostrados.length"
        class="min-h-0 flex-1 rounded-md border border-border"
      >
        <Table>
          <TableHeader class="sticky top-0 z-10 bg-background">
            <TableRow>
              <TableHead>Documento</TableHead>
              <template v-if="esCarpetaObsoleto">
                <TableHead class="w-48">Motivo</TableHead>
                <TableHead class="w-36">Pasó a obsoleto</TableHead>
                <TableHead class="w-36">Por</TableHead>
                <TableHead class="w-28">Subido</TableHead>
              </template>
              <template v-else>
                <TableHead class="w-32">Tipo</TableHead>
                <TableHead class="w-32">Subido</TableHead>
              </template>
              <TableHead class="w-28 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="archivo in archivosMostrados" :key="archivo.id">
              <TableCell>
                <div class="flex items-center gap-2">
                  <component
                    :is="TIPO_ICONO[archivo.tipo]"
                    class="h-4 w-4 shrink-0 text-muted-foreground"
                  />
                  <span class="truncate">{{ archivo.nombre }}</span>
                  <span
                    v-if="porLeer.has(archivo.id)"
                    class="inline-flex shrink-0 rounded-md border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300"
                  >
                    Por leer
                  </span>
                </div>
              </TableCell>
              <template v-if="esCarpetaObsoleto">
                <TableCell>
                  <Badge variant="secondary">{{ etiquetaMotivoObsoleto(archivo.motivoObsoleto) }}</Badge>
                  <p v-if="archivo.detalleObsoleto" class="mt-1 text-xs text-muted-foreground">
                    {{ archivo.detalleObsoleto }}
                  </p>
                </TableCell>
                <TableCell class="text-muted-foreground">
                  {{ formatFecha(archivo.obsoletoEn) }}
                </TableCell>
                <TableCell class="text-muted-foreground">
                  {{ archivo.obsoletoPorNombre ?? '—' }}
                </TableCell>
                <TableCell class="text-muted-foreground">
                  {{ formatFecha(archivo.fechaSubida) }}
                </TableCell>
              </template>
              <template v-else>
                <TableCell>
                  <Badge variant="secondary">{{ TIPO_LABEL[archivo.tipo] }}</Badge>
                </TableCell>
                <TableCell class="text-muted-foreground">
                  {{ formatFecha(archivo.fechaSubida) }}
                </TableCell>
              </template>
              <TableCell class="text-right">
                <Button
                  v-if="puedeAbrirArchivo(archivo)"
                  variant="ghost"
                  size="icon"
                  :title="tieneVisor(archivo) ? 'Ver' : 'Descargar'"
                  @click="verArchivo(archivo)"
                >
                  <Eye v-if="tieneVisor(archivo)" class="h-4 w-4" />
                  <Download v-else class="h-4 w-4" />
                </Button>
                <Button
                  v-if="porLeer.has(archivo.id) && !tieneVisor(archivo)"
                  variant="ghost"
                  size="icon"
                  title="Confirmar lectura"
                  :aria-label="`Confirmar lectura de ${archivo.nombre}`"
                  @click="confirmarDesdeFila(archivo)"
                >
                  <BookOpenCheck class="h-4 w-4" />
                </Button>
                <Button
                  v-if="puedeMoverAObsoleto(archivo)"
                  variant="ghost"
                  size="icon"
                  title="Pasar a Obsoleto"
                  aria-label="Pasar a Obsoleto"
                  @click="pedirPasoObsoleto(archivo)"
                >
                  <Archive class="h-4 w-4" />
                </Button>
                <Button
                  v-if="puedeEliminarArchivo(archivo, contenido.carpeta, ruta)"
                  variant="ghost"
                  size="icon"
                  title="Eliminar" aria-label="Eliminar"
                  class="text-destructive hover:text-destructive"
                  @click="eliminarArchivo(archivo.id)"
                >
                  <Trash2 class="h-4 w-4" />
                </Button>
                <span
                  v-if="
                    !puedeAbrirArchivo(archivo) &&
                    !(porLeer.has(archivo.id) && !tieneVisor(archivo)) &&
                    !puedeMoverAObsoleto(archivo) &&
                    !puedeEliminarArchivo(archivo, contenido.carpeta, ruta)
                  "
                  class="text-xs text-muted-foreground"
                >
                  —
                </span>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </ScrollArea>
    </template>

    <PasarObsoletoDialog
      v-model:open="dialogoObsoleto"
      :archivo="archivoParaObsoleto"
      @movido="cargar()"
    />
  </div>
</template>
