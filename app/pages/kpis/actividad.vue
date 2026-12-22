<!-- pages/kpis/actividad.vue -->
<!--
  Registro de actividad de documentos de KPIs/ISO: quién subió, abrió, descargó,
  eliminó o pasó a Obsoleto cada documento y cuándo. Evidencia para la ISO.
  Solo admin general o Admin de KPIs (rutasPermisos.ts + EsAdminKpisGuard en el backend).
  Filtra y pagina en el servidor: el registro crece con cada documento abierto.
-->
<script setup lang="ts">
import { ArrowLeft, Download, History, Search } from "@lucide/vue";
import { toast } from "vue-sonner";
import ProgressBar from "~/components/ui/ProgressBar.vue";
import { useXlsxExport, type XlsxColumn } from "~/composables/useCsvExport";
import { MAXIMO_EXPORTACION, useActividadDocumentos } from "~/composables/useActividadDocumentos";
import { formatFechaHora } from "~/utils/fechaHora";
import {
  ACCIONES_DOCUMENTO,
  claseAccion,
  etiquetaAccion,
  rangoPorDefecto,
  type AccionDocumento,
  type FiltrosActividad,
  type RegistroActividad,
} from "~/utils/actividadDocumentos";

const POR_PAGINA = 50;
const TODOS = "todos";

const { listar, usuarios: listarUsuarios } = useActividadDocumentos();
const { progress, isExporting, exportar } = useXlsxExport();

const rango = rangoPorDefecto();
const desde = ref(rango.desde);
const hasta = ref(rango.hasta);
const usuario = ref<string>(TODOS);
const accion = ref<string>(TODOS);
const buscar = ref("");
/** `buscar` con un respiro, para no pedir al backend con cada tecla. */
const buscarAplicado = ref("");
let temporizador: ReturnType<typeof setTimeout> | undefined;
watch(buscar, (v) => {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => (buscarAplicado.value = v), 350);
});
onBeforeUnmount(() => clearTimeout(temporizador));

const usuarios = ref<{ id: number; nombre: string }[]>([]);
const registros = ref<RegistroActividad[]>([]);
const total = ref(0);
const pagina = ref(1);
const cargando = ref(true);
const error = ref("");

const filtros = computed<FiltrosActividad>(() => ({
  desde: desde.value || undefined,
  hasta: hasta.value || undefined,
  usuarioId: usuario.value === TODOS ? undefined : Number(usuario.value),
  accion: accion.value === TODOS ? undefined : (accion.value as AccionDocumento),
  buscar: buscarAplicado.value,
}));

const totalPaginas = computed(() => Math.max(1, Math.ceil(total.value / POR_PAGINA)));
const rangoInvalido = computed(() => !!desde.value && !!hasta.value && desde.value > hasta.value);

/** Cuenta los pedidos: si llega la respuesta de uno viejo, se descarta. */
let consulta = 0;
async function cargar() {
  if (rangoInvalido.value) return;
  const id = ++consulta;
  cargando.value = true;
  error.value = "";
  try {
    const r = await listar(filtros.value, pagina.value, POR_PAGINA);
    if (id !== consulta) return;
    registros.value = r.items;
    total.value = r.total;
  } catch (e: any) {
    if (id !== consulta) return;
    error.value =
      e?.response?.status === 403
        ? "Solo el administrador o el Admin de KPIs pueden ver este registro."
        : "No se pudo cargar el registro de actividad.";
    registros.value = [];
    total.value = 0;
  } finally {
    if (id === consulta) cargando.value = false;
  }
}

// Cambiar un filtro vuelve a la página 1; si ya estaba en la 1, el watch de abajo no corre.
watch(filtros, () => {
  if (pagina.value !== 1) pagina.value = 1;
  else cargar();
});
watch(pagina, () => cargar());

onMounted(async () => {
  cargar();
  try {
    usuarios.value = await listarUsuarios();
  } catch {
    // sin la lista solo falta el filtro por usuario; la tabla sigue andando
  }
});

function limpiarFiltros() {
  const r = rangoPorDefecto();
  desde.value = r.desde;
  hasta.value = r.hasta;
  usuario.value = TODOS;
  accion.value = TODOS;
  buscar.value = "";
  buscarAplicado.value = "";
}

const columnas: XlsxColumn<RegistroActividad>[] = [
  { key: (r) => formatFechaHora(r.createdAt), label: "Fecha y hora", width: 20 },
  { key: "usuarioNombre", label: "Usuario", width: 24 },
  {
    key: (r) => etiquetaAccion(r.accion),
    label: "Acción",
    width: 16,
    colorFill: (_v, r) =>
      r.accion === "ELIMINADO" ? "FFFDE2E2" : r.accion === "PASADO_A_OBSOLETO" ? "FFFFF4D6" : undefined,
  },
  { key: "archivoNombre", label: "Documento", width: 44 },
  { key: (r) => r.tipoArchivo ?? "", label: "Tipo", width: 12 },
  { key: (r) => (r.modulo === "ISO" ? "ISO" : "KPIs"), label: "Módulo", width: 8 },
  { key: "carpetaRuta", label: "Carpeta", width: 50 },
  { key: (r) => r.detalle ?? "", label: "Detalle", width: 40 },
];

async function exportarXlsx() {
  try {
    const r = await listar(filtros.value, 1, MAXIMO_EXPORTACION);
    if (r.items.length === 0) return;
    if (r.total > r.items.length) {
      toast.warning(
        `El Excel trae los ${r.items.length.toLocaleString("es-PE")} movimientos más recientes de ${r.total.toLocaleString("es-PE")}. Acotá las fechas para bajar el resto.`,
      );
    }
    await exportar(
      r.items,
      columnas,
      `actividad-documentos-${desde.value || "inicio"}-a-${hasta.value || "hoy"}.xlsx`,
    );
  } catch {
    toast.error("No se pudo exportar el registro");
  }
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-4 p-4 lg:p-6">
    <div class="flex shrink-0 flex-wrap items-start justify-between gap-3">
      <div class="flex items-start gap-2">
        <Button variant="ghost" size="icon" title="Volver" aria-label="Volver" as-child>
          <NuxtLink to="/kpis">
            <ArrowLeft class="h-4 w-4" />
          </NuxtLink>
        </Button>
        <div>
          <h1 class="text-2xl font-semibold">Registro de actividad</h1>
          <p class="text-sm text-muted-foreground">
            Quién subió, abrió, descargó, eliminó o pasó a Obsoleto cada documento de KPIs e ISO, y cuándo.
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        :disabled="isExporting || total === 0 || rangoInvalido"
        class="min-w-[168px] justify-center"
        @click="exportarXlsx"
      >
        <template v-if="isExporting">
          <ProgressBar :value="progress" compact class="w-20" />
          <span class="ml-2 text-xs tabular-nums text-muted-foreground">{{ Math.round(progress) }}%</span>
        </template>
        <template v-else>
          <Download class="mr-2 h-4 w-4" />
          Exportar Excel
        </template>
      </Button>
    </div>

    <div class="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.5fr)]">
      <div class="space-y-1.5">
        <Label for="actividad-desde">Desde</Label>
        <Input id="actividad-desde" v-model="desde" type="date" />
      </div>
      <div class="space-y-1.5">
        <Label for="actividad-hasta">Hasta</Label>
        <Input id="actividad-hasta" v-model="hasta" type="date" />
      </div>
      <div class="space-y-1.5">
        <Label for="actividad-usuario">Usuario</Label>
        <Select v-model="usuario">
          <SelectTrigger id="actividad-usuario" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem :value="TODOS">Todos</SelectItem>
            <SelectItem v-for="u in usuarios" :key="u.id" :value="String(u.id)">{{ u.nombre }}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div class="space-y-1.5">
        <Label for="actividad-accion">Acción</Label>
        <Select v-model="accion">
          <SelectTrigger id="actividad-accion" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem :value="TODOS">Todas</SelectItem>
            <SelectItem v-for="a in ACCIONES_DOCUMENTO" :key="a.valor" :value="a.valor">{{ a.etiqueta }}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div class="space-y-1.5">
        <Label for="actividad-buscar">Documento o carpeta</Label>
        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="actividad-buscar" v-model="buscar" placeholder="Buscar…" class="pl-8" />
        </div>
      </div>
    </div>

    <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 text-sm">
      <p v-if="rangoInvalido" class="text-destructive">La fecha "Desde" no puede ser posterior a "Hasta".</p>
      <p v-else class="text-muted-foreground">
        {{ total.toLocaleString("es-PE") }} movimiento{{ total === 1 ? "" : "s" }}
      </p>
      <Button variant="ghost" size="sm" @click="limpiarFiltros">Limpiar filtros</Button>
    </div>

    <ScrollArea class="min-h-0 flex-1 rounded-md border border-border">
      <Table>
        <TableHeader class="sticky top-0 z-10 bg-background">
          <TableRow>
            <TableHead class="w-40">Fecha y hora</TableHead>
            <TableHead>Usuario</TableHead>
            <TableHead class="w-36">Acción</TableHead>
            <TableHead>Documento</TableHead>
            <TableHead>Carpeta</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="cargando && registros.length === 0">
            <TableRow v-for="i in 6" :key="i">
              <TableCell v-for="j in 5" :key="j"><Skeleton class="h-4 w-full" /></TableCell>
            </TableRow>
          </template>
          <TableRow v-else-if="error">
            <TableCell colspan="5" class="py-8 text-center">
              <p class="mb-2 text-sm text-destructive">{{ error }}</p>
              <Button variant="outline" size="sm" @click="cargar()">Reintentar</Button>
            </TableCell>
          </TableRow>
          <TableRow v-else-if="registros.length === 0">
            <TableCell colspan="5" class="py-10 text-center text-muted-foreground">
              <History class="mx-auto mb-2 h-6 w-6" />
              No hay movimientos con estos filtros.
            </TableCell>
          </TableRow>
          <template v-else>
            <TableRow v-for="r in registros" :key="r.id" :class="cargando ? 'opacity-60' : ''">
              <TableCell class="whitespace-nowrap tabular-nums">{{ formatFechaHora(r.createdAt) }}</TableCell>
              <TableCell class="max-w-44 truncate" :title="r.usuarioNombre">{{ r.usuarioNombre }}</TableCell>
              <TableCell>
                <span
                  class="inline-flex whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium"
                  :class="claseAccion(r.accion)"
                >
                  {{ etiquetaAccion(r.accion) }}
                </span>
              </TableCell>
              <TableCell class="max-w-80">
                <p class="truncate font-medium" :title="r.archivoNombre">{{ r.archivoNombre }}</p>
                <p v-if="r.detalle" class="truncate text-xs text-muted-foreground" :title="r.detalle">
                  {{ r.detalle }}
                </p>
              </TableCell>
              <TableCell class="max-w-80 truncate text-muted-foreground" :title="r.carpetaRuta">
                {{ r.carpetaRuta }}
              </TableCell>
            </TableRow>
          </template>
        </TableBody>
      </Table>
    </ScrollArea>

    <div v-if="totalPaginas > 1" class="flex shrink-0 items-center justify-end gap-2 text-sm">
      <span class="text-muted-foreground">Página {{ pagina }} de {{ totalPaginas }}</span>
      <Button variant="outline" size="sm" :disabled="pagina <= 1 || cargando" @click="pagina--">Anterior</Button>
      <Button variant="outline" size="sm" :disabled="pagina >= totalPaginas || cargando" @click="pagina++">
        Siguiente
      </Button>
    </div>
  </div>
</template>
