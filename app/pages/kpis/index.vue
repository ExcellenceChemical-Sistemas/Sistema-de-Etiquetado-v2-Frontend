<!-- pages/kpis/index.vue -->
<script setup lang="ts">
import { BookOpenCheck, ChartColumn, ChevronRight, FileText, FolderKanban, History, ListChecks } from "@lucide/vue";
import { agruparRaicesPorAnio } from '~/utils/aniosKpis'
import type { Carpeta, PendientesLectura } from '~/composables/useCarpetas'
import { useAccesoKpisIso } from '~/composables/useAccesoKpisIso'
import NuevoAnioDialog from '~/components/kpis/NuevoAnioDialog.vue'
import EliminarAnioDialog from '~/components/kpis/EliminarAnioDialog.vue'

const { listarRaices } = useCarpetas()
const { cargar: cargarUsuarioActual, esAdmin, usuarioActual } = useUsuarioActual()
/** El registro de actividad y la lista maestra los revisa quien gestiona accesos (ver rutasPermisos.ts). */
const veActividad = computed(() => esAdmin.value || usuarioActual.value?.esAdminKpis === true)
const { puedeVerCarpeta } = useAccesoKpisIso()

const { pendientesLectura } = useArchivos()

const raices = ref<Awaited<ReturnType<typeof listarRaices>>>([])
const cargando = ref(true)
/** Documentos ISO que el usuario todavía no confirmó haber leído. */
const porLeer = ref<PendientesLectura>({ raizId: null, documentos: [] })
const MAX_POR_LEER = 5

onMounted(async () => {
  // el filtro de abajo depende de usuarioActual, así que se pide en paralelo
  const [lista] = await Promise.all([listarRaices(), cargarUsuarioActual()])
  raices.value = lista
  cargando.value = false
  // Aparte y sin bloquear: si falla, simplemente no se muestra el aviso.
  pendientesLectura()
    .then((r) => (porLeer.value = r))
    .catch(() => undefined)
})

async function recargarRaices() {
  raices.value = await listarRaices()
}

/**
 * GET /carpetas/raiz devuelve las dos raíces (KPIs e ISO) a todo el mundo;
 * acá se muestran solo las que el usuario puede abrir, igual que
 * archivosVisibles en [id].vue.
 */
const raicesVisibles = computed(() => raices.value.filter((r) => puedeVerCarpeta(r)))

/** Un bloque por año (el más nuevo arriba) con sus indicadores y su ISO lado a lado. */
const grupos = computed(() => agruparRaicesPorAnio(raicesVisibles.value))

/**
 * "Eliminar año" (deshacer un "Crear año" por error): solo admin, solo el año más
 * nuevo y solo si queda otro. Se mira sobre todas las raíces, no las visibles.
 */
const anioEliminable = computed(() => {
  if (!esAdmin.value) return null
  const anios = agruparRaicesPorAnio(raices.value).anios
  return anios.length > 1 ? anios[0]!.anio : null
})

/** Cómo se presenta cada raíz dentro de su año. */
function tarjeta(raiz: Carpeta) {
  return raiz.modulo === 'KPIS'
    ? { titulo: 'Indicadores (KPIs)', icono: ChartColumn }
    : { titulo: 'Documentación ISO', icono: FileText }
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-4 p-4 lg:p-6">
    <div class="flex shrink-0 flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold">KPIs y Documentación ISO</h1>
        <p class="text-sm text-muted-foreground">
          Indicadores por proceso y documentación del sistema de gestión
        </p>
      </div>
      <div v-if="!cargando" class="flex flex-wrap items-center gap-2">
        <Button v-if="veActividad" variant="outline" as-child>
          <NuxtLink to="/kpis/lista-maestra">
            <ListChecks class="mr-2 h-4 w-4" />
            Lista maestra
          </NuxtLink>
        </Button>
        <Button v-if="veActividad" variant="outline" as-child>
          <NuxtLink to="/kpis/actividad">
            <History class="mr-2 h-4 w-4" />
            Registro de actividad
          </NuxtLink>
        </Button>
        <!-- Solo esAdmin: crea contenido en todo el módulo (esAdminKpis no alcanza) -->
        <NuevoAnioDialog v-if="esAdmin" :raices="raices" @creado="recargarRaices" />
      </div>
    </div>

    <Card
      v-if="porLeer.raizId && porLeer.documentos.length"
      class="shrink-0 border-amber-500/40 bg-amber-500/5"
    >
      <CardHeader>
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div class="shrink-0 rounded-md bg-amber-500/15 p-2">
              <BookOpenCheck class="h-5 w-5 text-amber-800 dark:text-amber-300" />
            </div>
            <div>
              <CardTitle class="text-base">
                {{ porLeer.documentos.length === 1
                  ? 'Tenés 1 documento ISO por leer'
                  : `Tenés ${porLeer.documentos.length} documentos ISO por leer` }}
              </CardTitle>
              <CardDescription>
                Abrí cada uno y, cuando termines, tocá "Confirmar lectura".
              </CardDescription>
            </div>
          </div>
          <Button variant="outline" size="sm" as-child>
            <NuxtLink :to="`/kpis/${porLeer.raizId}`">Ver la carpeta ISO</NuxtLink>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <ul class="space-y-1 text-sm">
          <li v-for="d in porLeer.documentos.slice(0, MAX_POR_LEER)" :key="d.id">
            <NuxtLink
              :to="`/kpis/${porLeer.raizId}/documento/${d.id}`"
              class="hover:underline"
            >
              {{ d.nombre }}
            </NuxtLink>
          </li>
        </ul>
        <p v-if="porLeer.documentos.length > MAX_POR_LEER" class="mt-1 text-sm text-muted-foreground">
          y {{ porLeer.documentos.length - MAX_POR_LEER }} más
        </p>
      </CardContent>
    </Card>

    <div v-if="cargando" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Card v-for="n in 2" :key="n">
        <CardHeader>
          <div class="flex items-center gap-3">
            <Skeleton class="h-9 w-9 rounded-md" />
            <div class="space-y-2">
              <Skeleton class="h-5 w-44" />
              <Skeleton class="h-4 w-16" />
            </div>
          </div>
        </CardHeader>
      </Card>
    </div>

    <p v-else-if="raicesVisibles.length === 0" class="text-sm text-muted-foreground">
      No hay carpetas disponibles.
    </p>

    <div v-else class="space-y-6">
      <section
        v-for="grupo in grupos.anios"
        :key="grupo.anio"
        class="space-y-2"
        :aria-labelledby="`anio-${grupo.anio}`"
      >
        <div class="flex items-center justify-between gap-2">
          <h2 :id="`anio-${grupo.anio}`" class="text-lg font-semibold">{{ grupo.anio }}</h2>
          <EliminarAnioDialog
            v-if="grupo.anio === anioEliminable"
            :anio="grupo.anio"
            @eliminado="recargarRaices"
          />
        </div>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <template v-for="raiz in [grupo.kpis, grupo.iso]" :key="raiz?.id ?? 'vacio'">
            <NuxtLink v-if="raiz" :to="`/kpis/${raiz.id}`" class="group">
              <Card class="h-full transition-colors hover:border-primary/40 hover:bg-muted/40">
                <CardHeader>
                  <div class="flex items-center justify-between gap-3">
                    <div class="flex min-w-0 items-center gap-3">
                      <div class="shrink-0 rounded-md bg-primary/10 p-2">
                        <component :is="tarjeta(raiz).icono" class="h-5 w-5 text-primary" />
                      </div>
                      <div class="min-w-0">
                        <CardTitle class="truncate text-base">{{ tarjeta(raiz).titulo }}</CardTitle>
                        <p class="truncate text-sm text-muted-foreground">{{ raiz.nombre }}</p>
                      </div>
                    </div>
                    <ChevronRight
                      class="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                    />
                  </div>
                </CardHeader>
              </Card>
            </NuxtLink>
          </template>
        </div>
      </section>

      <section v-if="grupos.otras.length" class="space-y-2">
        <h2 class="text-lg font-semibold">Otras carpetas</h2>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <NuxtLink
            v-for="raiz in grupos.otras"
            :key="raiz.id"
            :to="`/kpis/${raiz.id}`"
            class="group"
          >
            <Card class="h-full transition-colors hover:border-primary/40 hover:bg-muted/40">
              <CardHeader>
                <div class="flex items-center gap-3">
                  <div class="shrink-0 rounded-md bg-primary/10 p-2">
                    <FolderKanban class="h-5 w-5 text-primary" />
                  </div>
                  <CardTitle class="truncate text-base">{{ raiz.nombre }}</CardTitle>
                  <Badge variant="secondary">{{ raiz.modulo }}</Badge>
                </div>
              </CardHeader>
            </Card>
          </NuxtLink>
        </div>
      </section>
    </div>
  </div>
</template>
