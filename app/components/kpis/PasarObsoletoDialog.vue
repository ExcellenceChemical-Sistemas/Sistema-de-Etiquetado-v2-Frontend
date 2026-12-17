<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { Loader2 } from "@lucide/vue";
import { toast } from "vue-sonner";
import { useArchivos, type Archivo, type MotivoObsoleto } from "~/composables/useCarpetas";
import {
  MAX_DETALLE_OBSOLETO,
  MOTIVOS_OBSOLETO,
  problemaPasoObsoleto,
} from "~/utils/obsoleto";

/**
 * Pasa un documento vigente de la raíz de ISO a Obsoleto con su motivo. El
 * archivo se mueve tal cual (no se copia ni se borra). La página solo ofrece el
 * botón a quien puede (useAccesoKpisIso.puedePasarAObsoleto); el backend lo valida igual.
 */
const props = defineProps<{ archivo: Archivo | null }>();
const open = defineModel<boolean>("open", { required: true });
const emit = defineEmits<{ movido: [] }>();

const { pasarAObsoleto } = useArchivos();

const motivo = ref<MotivoObsoleto | null>(null);
const detalle = ref("");
const enviando = ref(false);
const intentado = ref(false);

watch(open, (abierto) => {
  if (abierto) {
    motivo.value = null;
    detalle.value = "";
    intentado.value = false;
  }
});

const problema = computed(() => problemaPasoObsoleto(motivo.value, detalle.value));

async function confirmar() {
  intentado.value = true;
  if (problema.value || !props.archivo || !motivo.value) return;
  enviando.value = true;
  try {
    await pasarAObsoleto(props.archivo.id, motivo.value, detalle.value);
    toast.success(`«${props.archivo.nombre}» pasó a Obsoleto`);
    open.value = false;
    emit("movido");
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? "No se pudo pasar a Obsoleto");
  } finally {
    enviando.value = false;
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Pasar a Obsoleto</DialogTitle>
        <DialogDescription>
          <span class="font-medium text-foreground">{{ archivo?.nombre }}</span>
          deja de estar vigente y se mueve a la carpeta Obsoleto del año. No se
          borra: conserva quién lo subió y cuándo, y queda registrado quién lo
          pasó, cuándo y por qué.
        </DialogDescription>
      </DialogHeader>

      <fieldset class="space-y-2" :disabled="enviando">
        <legend class="mb-2 text-sm font-medium">¿Por qué deja de estar vigente?</legend>
        <label
          v-for="m in MOTIVOS_OBSOLETO"
          :key="m.valor"
          class="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm transition-colors"
          :class="motivo === m.valor ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/40'"
        >
          <input
            v-model="motivo"
            type="radio"
            name="motivo-obsoleto"
            :value="m.valor"
            class="mt-0.5 accent-primary"
          />
          <span>
            <span class="block font-medium">{{ m.etiqueta }}</span>
            <span class="block text-muted-foreground">{{ m.ayuda }}</span>
          </span>
        </label>
      </fieldset>

      <div class="space-y-2">
        <Label for="detalle-obsoleto">
          Aclaración {{ motivo === "OTRO" ? "" : "(opcional)" }}
        </Label>
        <Textarea
          id="detalle-obsoleto"
          v-model="detalle"
          :maxlength="MAX_DETALLE_OBSOLETO"
          :disabled="enviando"
          rows="2"
          placeholder="Ej.: reemplazado por la versión 2 del 16/12/2026"
        />
        <p v-if="intentado && problema" class="text-sm text-destructive">{{ problema }}</p>
      </div>

      <DialogFooter class="gap-2">
        <Button variant="outline" :disabled="enviando" @click="open = false">
          Cancelar
        </Button>
        <Button :disabled="enviando" @click="confirmar">
          <Loader2 v-if="enviando" class="h-4 w-4 animate-spin" />
          Pasar a Obsoleto
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
