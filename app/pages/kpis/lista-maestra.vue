<!-- pages/kpis/lista-maestra.vue -->
<!--
  Lista maestra de documentos del SGC (ISO 9001 7.5): los documentos vigentes de un
  año (raíz ISO-SGC-<año>) y los que pasaron a Obsoleto, con quién y cuándo. Solo
  nombres y datos de control, no el contenido. Solo admin general o Admin de KPIs
  (rutasPermisos.ts + EsAdminKpisGuard en el backend).
  La lista de un año es chica: se pide entera y se filtra en memoria.
-->
<script setup lang="ts">
import ExcelJS from "exceljs";
import { ArrowLeft, Download, FileText, Search } from "@lucide/vue";
import { toast } from "vue-sonner";
import ProgressBar from "~/components/ui/ProgressBar.vue";
import { agregarHojaTabla, useXlsxExport, type XlsxColumn } from "~/composables/useCsvExport";
import { useListaMaestra } from "~/composables/useListaMaestra";
import { formatFechaHora } from "~/utils/fechaHora";
import { etiquetaMotivoObsoleto } from "~/utils/obsoleto";
import {
  TIPOS_DOCUMENTO,
  contarPorTipo,
  etiquetaTipo,
  filtrarDocumentos,
  type DocumentoListaMaestra,
  type DocumentoObsoleto,
  type ListaMaestra,
  type TipoDocumento,
} from "~/utils/listaMaestra";

const TODOS = "todos";

const { obtener } = useListaMaestra();
const { progress, isExporting, exportarLibro } = useXlsxExport();

const datos = ref<ListaMaestra | null>(null);
const anio = ref<string>("");
const vista = ref<"vigentes" | "obsoletos">("vigentes");
const tipo = ref<string>(TODOS);
const buscar = ref("");
const cargando = ref(true);
const error = ref("");

/** Cuenta los pedidos: si llega la respuesta de uno viejo, se descarta. */
let consulta = 0;
async function cargar(anioPedido?: number) {
  const id = ++consulta;
  cargando.value = true;
  error.value = "";
  try {
    const r = await obtener(anioPedido);
    if (id !== consulta) return;
    datos.value = r;
    anio.value = String(r.anio);
  } catch (e: any) {
    if (id !== consulta) return;
    const status = e?.response?.status;
    error.value =
      status === 403
        ? "Solo el administrador o el Admin de KPIs pueden ver la lista maestra."
        : status === 404
          ? "Todavía no hay documentación ISO cargada."
          : "No se pudo cargar la lista maestra.";
    datos.value = null;
  } finally {
    if (id === consulta) cargando.value = false;
  }
}

onMounted(() => cargar());
watch(anio, (nuevo) => {
  if (datos.value && nuevo && Number(nuevo) !== datos.value.anio) cargar(Number(nuevo));
});

const tipoFiltro = computed(() => (tipo.value === TODOS ? undefined : (tipo.value as TipoDocumento)));
const vigentes = computed(() => filtrarDocumentos(datos.value?.vigentes ?? [], buscar.value, tipoFiltro.value));
const obsoletos = computed(() => filtrarDocumentos(datos.value?.obsoletos ?? [], buscar.value, tipoFiltro.value));
const filas = computed<(DocumentoListaMaestra | DocumentoObsoleto)[]>(() =>
  vista.value === "vigentes" ? vigentes.value : obsoletos.value,
);
const resumen = computed(() => contarPorTipo(datos.value?.vigentes ?? []));
const hayFiltros = computed(() => !!buscar.value.trim() || tipo.value !== TODOS);

function limpiarFiltros() {
  buscar.value = "";
  tipo.value = TODOS;
}

const columnasVigentes: XlsxColumn<DocumentoListaMaestra & { n: number }>[] = [
  { key: "n", label: "N°", width: 6 },
  { key: "nombre", label: "Documento", width: 60 },
  { key: (d) => etiquetaTipo(d.tipo), label: "Tipo", width: 12 },
  { key: (d) => formatFechaHora(d.fechaSubida), label: "Fecha de subida", width: 20 },
  { key: "subidoPor", label: "Subido por", width: 26 },
];

const columnasObsoletos: XlsxColumn<DocumentoObsoleto>[] = [
  { key: "nombre", label: "Documento", width: 60 },
  { key: (d) => etiquetaTipo(d.tipo), label: "Tipo", width: 12 },
  { key: (d) => formatFechaHora(d.fechaSubida), label: "Fecha de subida", width: 20 },
  { key: "subidoPor", label: "Subido por", width: 26 },
  { key: (d) => formatFechaHora(d.obsoletoEn), label: "Pasó a Obsoleto", width: 20 },
  { key: (d) => etiquetaMotivoObsoleto(d.motivoObsoleto), label: "Motivo", width: 18 },
  { key: (d) => d.detalleObsoleto ?? "", label: "Detalle", width: 40 },
  { key: (d) => d.obsoletoPorNombre ?? "—", label: "Lo pasó", width: 26 },
];

/** Exporta siempre la lista completa del año (sin los filtros de pantalla): es el registro oficial. */
async function exportarXlsx() {
  const d = datos.value;
  if (!d) return;
  try {
    await exportarLibro(() => {
      const libro = new ExcelJS.Workbook();
      const numerados = d.vigentes.map((v, i) => ({ ...v, n: i + 1 }));
      agregarHojaTabla(libro, numerados, columnasVigentes, `Vigentes ${d.anio}`);
      agregarHojaTabla(libro, d.obsoletos, columnasObsoletos, `Obsoletos ${d.anio}`);
      return libro;
    }, `lista-maestra-documentos-iso-${d.anio}.xlsx`);
  } catch {
    toast.error("No se pudo exportar la lista maestra");
  }
}

const esObsoleto = (d: DocumentoListaMaestra | DocumentoObsoleto): d is DocumentoObsoleto => "obsoletoEn" in d;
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
          <h1 class="text-2xl font-semibold">Lista maestra de documentos</h1>
          <p class="text-sm text-muted-foreground">
            Documentos vigentes y obsoletos del sistema de gestión de calidad (ISO) por año.
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        :disabled="isExporting || !datos || (datos.vigentes.length === 0 && datos.obsoletos.length === 0)"
        class="min-w-[168px] justify-center"
        title="Exporta la lista completa del año, vigentes y obsoletos en dos hojas"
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

    <div v-if="datos" class="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <Card class="gap-1 py-3">
        <CardContent class="px-4">
          <p class="text-xs text-muted-foreground">Vigentes</p>
          <p class="text-2xl font-semibold tabular-nums">{{ datos.vigentes.length }}</p>
        </CardContent>
      </Card>
      <Card v-for="t in TIPOS_DOCUMENTO" :key="t.valor" class="gap-1 py-3">
        <CardContent class="px-4">
          <p class="text-xs text-muted-foreground">{{ t.etiqueta }} vigentes</p>
          <p class="text-2xl font-semibold tabular-nums">{{ resumen[t.valor] }}</p>
        </CardContent>
      </Card>
      <Card class="gap-1 py-3">
        <CardContent class="px-4">
          <p class="text-xs text-muted-foreground">Obsoletos</p>
          <p class="text-2xl font-semibold tabular-nums">{{ datos.obsoletos.length }}</p>
        </CardContent>
      </Card>
    </div>

    <div class="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,12rem)_minmax(0,1fr)]">
      <div class="space-y-1.5">
        <Label for="lista-anio">Año</Label>
        <Select v-model="anio" :disabled="!datos">
          <SelectTrigger id="lista-anio" class="w-full">
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="a in datos?.anios ?? []" :key="a" :value="String(a)">{{ a }}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div class="space-y-1.5">
        <Label for="lista-tipo">Tipo</Label>
        <Select v-model="tipo">
          <SelectTrigger id="lista-tipo" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem :value="TODOS">Todos</SelectItem>
            <SelectItem v-for="t in TIPOS_DOCUMENTO" :key="t.valor" :value="t.valor">{{ t.etiqueta }}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div class="space-y-1.5">
        <Label for="lista-buscar">Documento</Label>
        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="lista-buscar" v-model="buscar" placeholder="Buscar por nombre o código…" class="pl-8" />
        </div>
      </div>
    </div>

    <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 text-sm">
      <div class="inline-flex rounded-md border border-border p-0.5" role="tablist" aria-label="Estado de los documentos">
        <button
          v-for="v in [
            { valor: 'vigentes', etiqueta: 'Vigentes', n: vigentes.length },
            { valor: 'obsoletos', etiqueta: 'Obsoletos', n: obsoletos.length },
          ] as const"
          :key="v.valor"
          type="button"
          role="tab"
          :aria-selected="vista === v.valor"
          class="rounded px-3 py-1 font-medium transition-colors"
          :class="vista === v.valor ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'"
          @click="vista = v.valor"
        >
          {{ v.etiqueta }} <span class="tabular-nums">({{ v.n }})</span>
        </button>
      </div>
      <Button v-if="hayFiltros" variant="ghost" size="sm" @click="limpiarFiltros">Limpiar filtros</Button>
    </div>

    <ScrollArea class="min-h-0 flex-1 rounded-md border border-border">
      <Table>
        <TableHeader class="sticky top-0 z-10 bg-background">
          <TableRow>
            <TableHead>Documento</TableHead>
            <TableHead class="w-28">Tipo</TableHead>
            <TableHead class="w-40">Fecha de subida</TableHead>
            <TableHead>Subido por</TableHead>
            <template v-if="vista === 'obsoletos'">
              <TableHead class="w-40">Pasó a Obsoleto</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead>Lo pasó</TableHead>
            </template>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="cargando && !datos">
            <TableRow v-for="i in 6" :key="i">
              <TableCell v-for="j in 4" :key="j"><Skeleton class="h-4 w-full" /></TableCell>
            </TableRow>
          </template>
          <TableRow v-else-if="error">
            <TableCell colspan="7" class="py-8 text-center">
              <p class="mb-2 text-sm text-destructive">{{ error }}</p>
              <Button variant="outline" size="sm" @click="cargar()">Reintentar</Button>
            </TableCell>
          </TableRow>
          <TableRow v-else-if="filas.length === 0">
            <TableCell colspan="7" class="py-10 text-center text-muted-foreground">
              <FileText class="mx-auto mb-2 h-6 w-6" />
              {{
                hayFiltros
                  ? "Ningún documento coincide con estos filtros."
                  : vista === "vigentes"
                    ? "No hay documentos vigentes este año."
                    : "Ningún documento pasó a Obsoleto este año."
              }}
            </TableCell>
          </TableRow>
          <template v-else>
            <TableRow v-for="d in filas" :key="d.id" :class="cargando ? 'opacity-60' : ''">
              <TableCell class="max-w-96">
                <p class="truncate font-medium" :title="d.nombre">{{ d.nombre }}</p>
                <p
                  v-if="esObsoleto(d) && d.detalleObsoleto"
                  class="truncate text-xs text-muted-foreground"
                  :title="d.detalleObsoleto"
                >
                  {{ d.detalleObsoleto }}
                </p>
              </TableCell>
              <TableCell>{{ etiquetaTipo(d.tipo) }}</TableCell>
              <TableCell class="whitespace-nowrap tabular-nums">{{ formatFechaHora(d.fechaSubida) }}</TableCell>
              <TableCell class="max-w-44 truncate" :title="d.subidoPor">{{ d.subidoPor }}</TableCell>
              <template v-if="esObsoleto(d)">
                <TableCell class="whitespace-nowrap tabular-nums">{{ formatFechaHora(d.obsoletoEn) }}</TableCell>
                <TableCell>{{ etiquetaMotivoObsoleto(d.motivoObsoleto) }}</TableCell>
                <TableCell class="max-w-44 truncate" :title="d.obsoletoPorNombre ?? ''">
                  {{ d.obsoletoPorNombre ?? "—" }}
                </TableCell>
              </template>
            </TableRow>
          </template>
        </TableBody>
      </Table>
    </ScrollArea>
  </div>
</template>
