<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from "vue";
import Spinner from "~/components/ui/Spinner.vue";
import { useBloqueoDocumento } from "~/composables/useBloqueoDocumento";
import { convertirHoja, hojasVisibles, MAX_COLUMNAS, MAX_FILAS, type HojaVista } from "~/utils/hojaExcel";
import { cn } from "~/lib/utils";

const props = defineProps<{
  url: string | null;
}>();

const hojas = ref<HojaVista[]>([]);
const activa = ref(0);
const cargando = ref(false);
const error = ref<string | null>(null);

// mismo bloqueo que los visores de PDF y Word
useBloqueoDocumento();

let peticion: AbortController | null = null;

async function cargar(url: string) {
  cargando.value = true;
  error.value = null;
  hojas.value = [];
  activa.value = 0;
  peticion?.abort();
  peticion = new AbortController();

  try {
    // Igual que el Word: el archivo se baja entero, ExcelJS necesita los bytes.
    // ExcelJS pesa bastante, así que se carga recién cuando alguien abre un Excel.
    const [respuesta, { default: ExcelJS }] = await Promise.all([
      fetch(url, { signal: peticion.signal }),
      import("exceljs"),
    ]);
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(await respuesta.arrayBuffer());
    hojas.value = hojasVisibles(libro.worksheets).map(convertirHoja);
    if (!hojas.value.length) error.value = "El libro no tiene hojas visibles";
  } catch (e: any) {
    if (e?.name === "AbortError") return;
    console.error("Error cargando el documento Excel:", e);
    error.value = "No se pudo cargar el documento";
  } finally {
    cargando.value = false;
  }
}

watch(
  () => props.url,
  (nuevaUrl) => {
    if (nuevaUrl) cargar(nuevaUrl);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  peticion?.abort();
});

const hoja = computed(() => hojas.value[activa.value] ?? null);
const anchoTotal = computed(() => (hoja.value?.anchos.reduce((a, b) => a + b, 0) ?? 0) + 40);

/** Letra de columna para el encabezado: 1 → A, 27 → AA. */
function letra(n: number): string {
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
</script>

<template>
  <!-- select-none: mismo disuasivo que los otros visores (no es protección real). -->
  <div class="flex h-full w-full select-none flex-col">
    <div v-if="cargando" class="flex flex-1 items-center justify-center">
      <Spinner class="h-6 w-6" />
    </div>

    <p v-else-if="error" class="flex flex-1 items-center justify-center text-sm text-destructive">
      {{ error }}
    </p>

    <template v-else-if="hoja">
      <!-- Scroll nativo en las dos direcciones: una hoja suele ser más ancha que la pantalla. -->
      <div class="scroll-tema min-h-0 flex-1 overflow-auto bg-white text-[11pt] text-black">
        <table
          class="border-separate border-spacing-0 font-sans"
          :style="{ width: `${anchoTotal}px`, tableLayout: 'fixed' }"
        >
          <colgroup>
            <col style="width: 40px" />
            <col v-for="(ancho, i) in hoja.anchos" :key="i" :style="{ width: `${ancho}px` }" />
          </colgroup>
          <thead>
            <tr>
              <th class="sticky left-0 top-0 z-20 border-b border-r border-neutral-300 bg-neutral-100" />
              <th
                v-for="col in hoja.columnas"
                :key="col"
                class="sticky top-0 z-10 border-b border-r border-neutral-300 bg-neutral-100 px-1 text-center text-xs font-normal text-neutral-600"
              >
                {{ letra(col) }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(fila, f) in hoja.filas" :key="f" :style="hoja.altos[f] ? { height: `${hoja.altos[f]}px` } : undefined">
              <th
                class="sticky left-0 z-10 border-b border-r border-neutral-300 bg-neutral-100 px-1 text-center text-xs font-normal text-neutral-600"
              >
                {{ hoja.numerosFila[f] }}
              </th>
              <template v-for="(celda, c) in fila" :key="c">
                <td
                  v-if="celda"
                  :colspan="celda.colspan"
                  :rowspan="celda.rowspan"
                  class="overflow-hidden border-b border-r border-neutral-200 px-1 leading-tight"
                  :style="celda.estilo"
                >{{ celda.texto }}</td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="flex shrink-0 items-center gap-2 border-t border-border bg-muted/40 px-2 py-1">
        <div class="scroll-tema flex min-w-0 flex-1 gap-1 overflow-x-auto" role="tablist" aria-label="Hojas del libro">
          <button
            v-for="(h, i) in hojas"
            :key="i"
            type="button"
            role="tab"
            :aria-selected="i === activa"
            :class="
              cn(
                'shrink-0 rounded px-3 py-1 text-sm transition-colors',
                i === activa ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground hover:bg-background/60',
              )
            "
            @click="activa = i"
          >
            {{ h.nombre }}
          </button>
        </div>
        <p class="shrink-0 text-xs text-muted-foreground">
          <span v-if="hoja.recortada">Se muestran las primeras {{ MAX_FILAS }} filas y {{ MAX_COLUMNAS }} columnas. </span>
          Vista previa: los gráficos e imágenes no se muestran.
        </p>
      </div>
    </template>
  </div>
</template>
