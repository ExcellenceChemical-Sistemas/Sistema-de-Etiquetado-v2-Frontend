<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { CalendarPlus, Loader2 } from "@lucide/vue";
import { toast } from "vue-sonner";
import { useCarpetas, type Carpeta } from "~/composables/useCarpetas";
import { aniosExistentes, anioSugerido } from "~/utils/aniosKpis";

/**
 * Cambio de año (fase 7): crea el árbol del año nuevo y copia los documentos
 * ISO vigentes del anterior. Solo lo muestra pages/kpis/index.vue a esAdmin;
 * el backend (EsAdminGuard) lo valida igual.
 */
const props = defineProps<{ raices: Carpeta[] }>();
const emit = defineEmits<{ creado: [] }>();

const { clonarAnio } = useCarpetas();

const open = ref(false);
const anio = ref<number | undefined>();
const creando = ref(false);

const existentes = computed(() => aniosExistentes(props.raices));
const origen = computed(() => (anio.value ? anio.value - 1 : undefined));

// Al abrir, se propone el siguiente al último año existente.
watch(open, (abierto) => {
  if (abierto) anio.value = anioSugerido(props.raices).anio;
});

/** Mismos chequeos que el backend, para no mandar algo que ya sabemos que da 409/404. */
const problema = computed<string | null>(() => {
  const a = anio.value;
  if (!a || !Number.isInteger(a) || a < 2000 || a > 2100) return "Ingresá un año válido";
  if (existentes.value.includes(a)) return `El año ${a} ya existe`;
  if (!existentes.value.includes(a - 1))
    return `No existe el año ${a - 1}, del que se copian los documentos ISO`;
  return null;
});

async function crear() {
  if (problema.value || !anio.value) return;
  creando.value = true;
  try {
    const r = await clonarAnio(anio.value);
    toast.success(
      `Año ${r.anio} creado: ${r.documentosCopiados} documento(s) ISO copiados de ${r.anioOrigen}`,
    );
    open.value = false;
    emit("creado");
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? "No se pudo crear el año");
  } finally {
    creando.value = false;
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <Button variant="outline" size="sm">
        <CalendarPlus class="h-4 w-4" />
        Crear año
      </Button>
    </DialogTrigger>
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Crear año nuevo</DialogTitle>
        <DialogDescription>
          Se crean las carpetas de indicadores de los 8 procesos y la carpeta ISO
          del año. Los documentos vigentes de ISO del año anterior se copian al
          nuevo; los de Obsoleto y los reportes de indicadores no.
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-2">
        <Label for="nuevo-anio">Año</Label>
        <Input
          id="nuevo-anio"
          v-model.number="anio"
          type="number"
          min="2000"
          max="2100"
          :disabled="creando"
        />
        <p v-if="problema" class="text-sm text-destructive">{{ problema }}</p>
        <p v-else class="text-sm text-muted-foreground">
          Se copian los documentos de ISO-SGC-{{ origen }}.
        </p>
      </div>

      <DialogFooter class="gap-2">
        <Button variant="outline" :disabled="creando" @click="open = false">
          Cancelar
        </Button>
        <Button :disabled="creando || !!problema" @click="crear">
          <Loader2 v-if="creando" class="h-4 w-4 animate-spin" />
          Crear año {{ anio ?? "" }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
