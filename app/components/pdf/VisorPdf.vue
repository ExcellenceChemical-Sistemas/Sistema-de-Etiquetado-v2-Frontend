<script setup lang="ts">
import { ref, watch, nextTick, onMounted, onBeforeUnmount } from "vue";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "@lucide/vue";
import { usePdfViewer, type FuentePdf } from "~/composables/usePdfViewer";
import { useBloqueoDocumento } from "~/composables/useBloqueoDocumento";
import Spinner from "~/components/ui/Spinner.vue";
import { ScrollArea } from "~/components/ui/scroll-area";

const props = withDefaults(
  defineProps<{
    /** URL del PDF o sus bytes (los PDF de KPIs/ISO llegan como bytes, sin URL firmada). */
    fuente: FuentePdf | null;
    /**
     * Fase 2: bloquea clic derecho, Ctrl/Cmd+P, Ctrl/Cmd+S y la impresión
     * desde el menú del navegador. La página lo prende para quien tiene "ver"
     * sin "descargar". Default `true` a propósito: un uso nuevo que se olvide
     * de pasarlo queda protegido, no expuesto.
     */
    bloquear?: boolean;
  }>(),
  { bloquear: true },
);

// Antes vivía dentro de usePdfViewer y bloqueaba a todos por igual; acá
// puede depender del permiso. Getter, para seguir el prop si cambia.
useBloqueoDocumento(() => props.bloquear);

const canvasEl = ref<HTMLCanvasElement | null>(null);
const contenedorEl = ref<HTMLElement | null>(null);

const {
  cargando,
  error,
  paginaActual,
  totalPaginas,
  cargar,
  siguiente,
  anterior,
  acercar,
  alejar,
  ajustarAncho,
} = usePdfViewer();

watch(
  () => props.fuente,
  async (nuevaFuente) => {
    if (!nuevaFuente) return;
    await nextTick();
    if (canvasEl.value && contenedorEl.value) {
      cargar(nuevaFuente, canvasEl.value, contenedorEl.value);
    }
  },
  { immediate: true },
);

let resizeObserver: ResizeObserver | null = null;
let resizeTimeout: ReturnType<typeof setTimeout> | null = null;

onMounted(() => {
  if (!contenedorEl.value) return;
  resizeObserver = new ResizeObserver(() => {
    if (resizeTimeout) clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => ajustarAncho(), 150);
  });
  resizeObserver.observe(contenedorEl.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  if (resizeTimeout) clearTimeout(resizeTimeout);
});
</script>

<template>
  <!-- select-none: acompaña al bloqueo de atajos, para que el contenido
       tampoco se pueda seleccionar y copiar.
       print:hidden: Ctrl+P ya está bloqueado, pero "Imprimir" desde el menú
       del navegador no se puede interceptar; con esto esa impresión sale sin
       el documento. -->
  <p v-if="bloquear" class="hidden text-sm print:block">
    Este documento no está disponible para imprimir.
  </p>
  <div class="flex h-full w-full select-none flex-col" :class="{ 'print:hidden': bloquear }">
    <div class="flex shrink-0 items-center justify-center gap-2 border-b border-border pb-2">
      <Button variant="ghost" size="icon" aria-label="Página anterior" title="Página anterior" :disabled="paginaActual <= 1" @click="anterior">
        <ChevronLeft class="h-4 w-4" />
      </Button>
      <span class="text-sm tabular-nums text-muted-foreground">
        {{ paginaActual }} / {{ totalPaginas || 1 }}
      </span>
      <Button variant="ghost" size="icon" aria-label="Página siguiente" title="Página siguiente" :disabled="paginaActual >= totalPaginas" @click="siguiente">
        <ChevronRight class="h-4 w-4" />
      </Button>
      <Separator orientation="vertical" class="mx-2 h-4" />
      <Button variant="ghost" size="icon" aria-label="Alejar" title="Alejar" @click="alejar">
        <ZoomOut class="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Acercar" title="Acercar" @click="acercar">
        <ZoomIn class="h-4 w-4" />
      </Button>
    </div>

    <!-- contenedorEl mide clientWidth para el ajuste de zoom del PDF
         (usePdfViewer.calcularEscalaAncho): tiene que ser el wrapper FIJO,
         no el que scrollea, para que el ancho no varíe con el scroll. El
         ScrollArea de shadcn vive adentro, sin afectar esa medición. -->
    <div ref="contenedorEl" class="relative min-h-0 flex-1 bg-muted/30">
      <ScrollArea class="h-full">
        <div class="min-h-full py-4">
          <div v-if="cargando" class="flex min-h-[50vh] items-center justify-center">
            <Spinner class="h-6 w-6" />
          </div>
          <p v-else-if="error" class="flex min-h-[50vh] items-center justify-center text-sm text-destructive">
            {{ error }}
          </p>
          <div class="flex justify-center">
            <canvas ref="canvasEl" class="shadow-md" :class="{ hidden: cargando || error }" />
          </div>
        </div>
      </ScrollArea>
    </div>
  </div>
</template>
