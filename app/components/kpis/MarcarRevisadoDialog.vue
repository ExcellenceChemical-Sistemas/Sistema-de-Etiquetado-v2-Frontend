<script setup lang="ts">
import { ref, watch } from "vue";
import { Loader2 } from "@lucide/vue";
import { toast } from "vue-sonner";
import { useListaMaestra } from "~/composables/useListaMaestra";
import { formatFechaHora } from "~/utils/fechaHora";
import type { DocumentoVigente } from "~/utils/listaMaestra";

/**
 * Marca un documento vigente de ISO como revisado hoy (revisión anual). Queda
 * en el registro de actividad con la observación, si se escribe una. Solo esAdmin
 * o esAdminKpis (lo valida el backend; la página ya está restringida a ellos).
 */
const props = defineProps<{ documento: DocumentoVigente | null }>();
const open = defineModel<boolean>("open", { required: true });
const emit = defineEmits<{ revisado: [] }>();

const MAX_OBSERVACION = 300;
const { marcarRevisado } = useListaMaestra();
const observacion = ref("");
const enviando = ref(false);

watch(open, (abierto) => {
  if (abierto) observacion.value = "";
});

async function confirmar() {
  if (!props.documento) return;
  enviando.value = true;
  try {
    const r = await marcarRevisado(props.documento.id, observacion.value);
    toast.success(
      `«${props.documento.nombre}» quedó revisado. Próxima revisión: ${new Date(r.proximaRevision).toLocaleDateString("es-PE")}`,
    );
    open.value = false;
    emit("revisado");
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? "No se pudo marcar como revisado");
  } finally {
    enviando.value = false;
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Marcar como revisado</DialogTitle>
        <DialogDescription>
          <span class="font-medium text-foreground">{{ documento?.nombre }}</span>
          queda revisado con fecha de hoy y la próxima revisión pasa a dentro de un año.
          <template v-if="documento?.ultimaRevisionEn">
            Última revisión: {{ formatFechaHora(documento.ultimaRevisionEn) }}
            <template v-if="documento.ultimaRevisionPorNombre">({{ documento.ultimaRevisionPorNombre }})</template>.
          </template>
          <template v-else>Nunca se marcó revisado: se contaba desde que se subió.</template>
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-2">
        <Label for="observacion-revision">Observación (opcional)</Label>
        <Textarea
          id="observacion-revision"
          v-model="observacion"
          :maxlength="MAX_OBSERVACION"
          :disabled="enviando"
          rows="2"
          placeholder="Ej.: sigue vigente sin cambios"
        />
        <p class="text-xs text-muted-foreground">Queda en el registro de actividad.</p>
      </div>

      <DialogFooter class="gap-2">
        <Button variant="outline" :disabled="enviando" @click="open = false">Cancelar</Button>
        <Button :disabled="enviando" @click="confirmar">
          <Loader2 v-if="enviando" class="h-4 w-4 animate-spin" />
          Marcar revisado
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
