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
import { ArrowLeft, CalendarCheck, Download, FileText, Search } from "@lucide/vue";
import MarcarRevisadoDialog from "~/components/kpis/MarcarRevisadoDialog.vue";
import LecturasDialog from "~/components/kpis/LecturasDialog.vue";
import { toast } from "vue-sonner";
import ProgressBar from "~/components/ui/ProgressBar.vue";
import { agregarHojaTabla, useXlsxExport, type XlsxColumn } from "~/composables/useCsvExport";
import { useListaMaestra } from "~/composables/useListaMaestra";
import { formatFechaHora } from "~/utils/fechaHora";
import { etiquetaMotivoObsoleto } from "~/utils/obsoleto";
import {
  DIAS_AVISO_REVISION,
  ESTADOS_REVISION,
  TIPOS_DOCUMENTO,
  claseEstadoRevision,
  claseLectura,
  contarConLecturaPendiente,
  contarPorEstadoRevision,
  etiquetaEstadoRevision,
  etiquetaTipo,
  filtrarDocumentos,
  ordenarPorRevision,
  textoLectura,
  type DocumentoListaMaestra,
  type DocumentoVigente,
  type EstadoRevision,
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
const revision = ref<string>(TODOS);
/** "Próxima revisión" ordena vencidas primero; "Nombre" es el orden de la lista. */
const orden = ref<"nombre" | "revision">("nombre");
const buscar = ref("");
/** Solo los vigentes que alguien todavía no confirmó haber leído. */
const soloSinLeer = ref(false);
const cargando = ref(true);
const error = ref("");

/** Cuenta los pedidos: si llega la respuesta de uno viejo, se descarta. */
let consulta = 0;
async function cargar(anioPedido?: number) {
  anioPedido ??= datos.value?.anio;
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

onMounted(() => cargar(undefined));
watch(anio, (nuevo) => {
  if (datos.value && nuevo && Number(nuevo) !== datos.value.anio) cargar(Number(nuevo));
});

const tipoFiltro = computed(() => (tipo.value === TODOS ? undefined : (tipo.value as TipoDocumento)));
const vigentes = computed(() => {
  const filtrados = filtrarDocumentos(datos.value?.vigentes ?? [], buscar.value, tipoFiltro.value).filter(
    (d) =>
      (revision.value === TODOS || d.estadoRevision === (revision.value as EstadoRevision)) &&
      (!soloSinLeer.value || d.lectura.pendientes.length > 0),
  );
  return orden.value === "revision" ? ordenarPorRevision(filtrados) : filtrados;
});
const obsoletos = computed(() => filtrarDocumentos(datos.value?.obsoletos ?? [], buscar.value, tipoFiltro.value));
const filas = computed<(DocumentoVigente | DocumentoObsoleto)[]>(() =>
  vista.value === "vigentes" ? vigentes.value : obsoletos.value,
);
const resumen = computed(() => contarPorEstadoRevision(datos.value?.vigentes ?? []));
const conLecturaPendiente = computed(() => contarConLecturaPendiente(datos.value?.vigentes ?? []));
const hayFiltros = computed(
  () => !!buscar.value.trim() || tipo.value !== TODOS || revision.value !== TODOS || soloSinLeer.value,
);

function limpiarFiltros() {
  buscar.value = "";
  tipo.value = TODOS;
  revision.value = TODOS;
  soloSinLeer.value = false;
}

/** Desde la tarjeta "Falta leer": solo los vigentes que alguien no confirmó. */
function verSinLeer() {
  vista.value = "vigentes";
  soloSinLeer.value = true;
}

const dialogoLecturas = ref(false);
const lecturasDe = ref<DocumentoVigente | null>(null);
function abrirLecturas(d: DocumentoVigente) {
  lecturasDe.value = d;
  dialogoLecturas.value = true;
}

/** Desde una tarjeta de resumen: muestra solo los vigentes en ese estado, en orden de revisión. */
function verEstado(estado: EstadoRevision) {
  vista.value = "vigentes";
  revision.value = estado;
  orden.value = "revision";
}

const dialogoRevision = ref(false);
const aRevisar = ref<DocumentoVigente | null>(null);
function abrirRevision(d: DocumentoVigente) {
  aRevisar.value = d;
  dialogoRevision.value = true;
}

const columnasVigentes: XlsxColumn<DocumentoVigente & { n: number }>[] = [
  { key: "n", label: "N°", width: 6 },
  { key: "nombre", label: "Documento", width: 60 },
  { key: (d) => etiquetaTipo(d.tipo), label: "Tipo", width: 12 },
  { key: (d) => formatFechaHora(d.fechaSubida), label: "Fecha de subida", width: 20 },
  { key: "subidoPor", label: "Subido por", width: 26 },
  { key: (d) => formatFechaHora(d.ultimaRevisionEn), label: "Última revisión", width: 20 },
  { key: (d) => d.ultimaRevisionPorNombre ?? "—", label: "Revisado por", width: 26 },
  { key: (d) => formatFecha(d.proximaRevision), label: "Próxima revisión", width: 16 },
  {
    key: (d) => etiquetaEstadoRevision(d.estadoRevision),
    label: "Revisión",
    width: 12,
    colorFill: (_v, d) =>
      d.estadoRevision === "VENCIDA" ? "FFFDE2E2" : d.estadoRevision === "POR_VENCER" ? "FFFFF4D6" : undefined,
  },
  {
    key: (d) => textoLectura(d.lectura),
    label: "Lectura",
    width: 10,
    colorFill: (_v, d) => (d.lectura.pendientes.length ? "FFFFF4D6" : undefined),
  },
  { key: (d) => d.lectura.pendientes.map((p) => p.nombre).join(", "), label: "Falta leer", width: 40 },
];

/** Una fila por confirmación: la evidencia de quién leyó qué y cuándo. */
type FilaLectura = { documento: string; persona: string; leidoEn: string };
const columnasLecturas: XlsxColumn<FilaLectura>[] = [
  { key: "documento", label: "Documento", width: 60 },
  { key: "persona", label: "Leído por", width: 26 },
  { key: (f) => formatFechaHora(f.leidoEn), label: "Fecha", width: 20 },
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
      const lecturas: FilaLectura[] = d.vigentes.flatMap((v) =>
        v.lectura.confirmaciones.map((c) => ({ documento: v.nombre, persona: c.usuarioNombre, leidoEn: c.leidoEn })),
      );
      agregarHojaTabla(libro, lecturas, columnasLecturas, `Lecturas ${d.anio}`);
      return libro;
    }, `lista-maestra-documentos-iso-${d.anio}.xlsx`);
  } catch {
    toast.error("No se pudo exportar la lista maestra");
  }
}

/** Solo la fecha, para la próxima revisión (la hora no importa). */
function formatFecha(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
}

type Fila = DocumentoVigente | DocumentoObsoleto;
const esObsoleto = (d: Fila): d is DocumentoObsoleto => "obsoletoEn" in d;
const esVigente = (d: Fila): d is DocumentoVigente => "estadoRevision" in d;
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
            Documentos vigentes y obsoletos del sistema de gestión de calidad (ISO) por año. Cada vigente se revisa una vez al año y lo tiene que leer quien tiene acceso a ISO.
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

    <div v-if="datos" class="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-5">
      <Card class="gap-1 py-3">
        <CardContent class="px-4">
          <p class="text-xs text-muted-foreground">Vigentes</p>
          <p class="text-2xl font-semibold tabular-nums">{{ datos.vigentes.length }}</p>
        </CardContent>
      </Card>
      <button
        v-for="e in ESTADOS_REVISION.filter((x) => x.valor !== 'AL_DIA')"
        :key="e.valor"
        type="button"
        class="text-left"
        :aria-label="`Ver los documentos con la revisión ${e.etiqueta.toLowerCase()}`"
        @click="verEstado(e.valor)"
      >
        <Card class="h-full gap-1 py-3 transition-colors hover:bg-muted/40">
          <CardContent class="px-4">
            <p class="text-xs text-muted-foreground">
              {{ e.valor === "VENCIDA" ? "Revisión vencida" : `Revisión en ${DIAS_AVISO_REVISION} días o menos` }}
            </p>
            <p
              class="text-2xl font-semibold tabular-nums"
              :class="resumen[e.valor] > 0 && (e.valor === 'VENCIDA' ? 'text-destructive' : 'text-amber-700 dark:text-amber-300')"
            >
              {{ resumen[e.valor] }}
            </p>
          </CardContent>
        </Card>
      </button>
      <button
        type="button"
        class="text-left"
        aria-label="Ver los documentos que alguien todavía no leyó"
        @click="verSinLeer"
      >
        <Card class="h-full gap-1 py-3 transition-colors hover:bg-muted/40">
          <CardContent class="px-4">
            <p class="text-xs text-muted-foreground">Falta que alguien los lea</p>
            <p
              class="text-2xl font-semibold tabular-nums"
              :class="conLecturaPendiente > 0 && 'text-amber-700 dark:text-amber-300'"
            >
              {{ conLecturaPendiente }}
            </p>
          </CardContent>
        </Card>
      </button>
      <Card class="gap-1 py-3">
        <CardContent class="px-4">
          <p class="text-xs text-muted-foreground">Obsoletos</p>
          <p class="text-2xl font-semibold tabular-nums">{{ datos.obsoletos.length }}</p>
        </CardContent>
      </Card>
    </div>

    <div class="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,8rem)_minmax(0,10rem)_minmax(0,10rem)_minmax(0,11rem)_minmax(0,1fr)]">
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
        <Label for="lista-revision">Revisión</Label>
        <Select v-model="revision" :disabled="vista !== 'vigentes'">
          <SelectTrigger id="lista-revision" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem :value="TODOS">Todas</SelectItem>
            <SelectItem v-for="e in ESTADOS_REVISION" :key="e.valor" :value="e.valor">{{ e.etiqueta }}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div class="space-y-1.5">
        <Label for="lista-orden">Ordenar por</Label>
        <Select v-model="orden" :disabled="vista !== 'vigentes'">
          <SelectTrigger id="lista-orden" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="nombre">Nombre</SelectItem>
            <SelectItem value="revision">Próxima revisión</SelectItem>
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
      <div class="flex items-center gap-2">
        <span
          v-if="soloSinLeer && vista === 'vigentes'"
          class="inline-flex items-center rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300"
        >
          Solo los que falta que alguien lea
        </span>
        <Button v-if="hayFiltros" variant="ghost" size="sm" @click="limpiarFiltros">Limpiar filtros</Button>
      </div>
    </div>

    <ScrollArea class="min-h-0 flex-1 rounded-md border border-border">
      <Table>
        <TableHeader class="sticky top-0 z-10 bg-background">
          <TableRow>
            <TableHead>Documento</TableHead>
            <TableHead class="w-28">Tipo</TableHead>
            <TableHead class="w-40">Fecha de subida</TableHead>
            <TableHead>Subido por</TableHead>
            <template v-if="vista === 'vigentes'">
              <TableHead class="w-40">Última revisión</TableHead>
              <TableHead class="w-44">Próxima revisión</TableHead>
              <TableHead class="w-24">Lectura</TableHead>
              <TableHead class="w-12"><span class="sr-only">Acciones</span></TableHead>
            </template>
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
            <TableCell colspan="8" class="py-8 text-center">
              <p class="mb-2 text-sm text-destructive">{{ error }}</p>
              <Button variant="outline" size="sm" @click="cargar()">Reintentar</Button>
            </TableCell>
          </TableRow>
          <TableRow v-else-if="filas.length === 0">
            <TableCell colspan="8" class="py-10 text-center text-muted-foreground">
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
              <template v-if="esVigente(d)">
                <TableCell>
                  <p class="whitespace-nowrap tabular-nums">{{ d.ultimaRevisionEn ? formatFecha(d.ultimaRevisionEn) : "Nunca" }}</p>
                  <p v-if="d.ultimaRevisionPorNombre" class="max-w-36 truncate text-xs text-muted-foreground">
                    {{ d.ultimaRevisionPorNombre }}
                  </p>
                </TableCell>
                <TableCell>
                  <div class="flex items-center gap-2 whitespace-nowrap">
                    <span class="tabular-nums">{{ formatFecha(d.proximaRevision) }}</span>
                    <span
                      v-if="d.estadoRevision !== 'AL_DIA'"
                      class="inline-flex rounded-md border px-1.5 py-0.5 text-xs font-medium"
                      :class="claseEstadoRevision(d.estadoRevision)"
                    >
                      {{ etiquetaEstadoRevision(d.estadoRevision) }}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <button
                    type="button"
                    class="inline-flex rounded-md border px-1.5 py-0.5 text-xs font-medium tabular-nums whitespace-nowrap hover:opacity-80"
                    :class="claseLectura(d.lectura)"
                    :title="d.lectura.pendientes.length ? `Falta: ${d.lectura.pendientes.map((p) => p.nombre).join(', ')}` : 'Ver quiénes lo leyeron'"
                    :aria-label="`Lectura de ${d.nombre}: ${textoLectura(d.lectura)}`"
                    @click="abrirLecturas(d)"
                  >
                    {{ textoLectura(d.lectura) }}
                  </button>
                </TableCell>
                <TableCell class="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Marcar revisado"
                    :aria-label="`Marcar revisado ${d.nombre}`"
                    @click="abrirRevision(d)"
                  >
                    <CalendarCheck class="h-4 w-4" />
                  </Button>
                </TableCell>
              </template>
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

    <MarcarRevisadoDialog v-model:open="dialogoRevision" :documento="aRevisar" @revisado="cargar()" />
    <LecturasDialog v-model:open="dialogoLecturas" :documento="lecturasDe" />
  </div>
</template>
