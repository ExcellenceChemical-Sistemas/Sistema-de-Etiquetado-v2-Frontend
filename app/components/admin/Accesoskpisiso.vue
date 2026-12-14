<script setup lang="ts">
import { computed } from "vue";
import { CheckCheck, X } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  PROCESOS_INDICADOR,
  PROCESO_INDICADOR_LABEL,
  ACCIONES_DOCUMENTO,
  accesosKpisIsoCompletos,
  marcarTodosAccesosKpisIso,
  type AccesosKpisIsoState,
} from "~/utils/permisos";

const props = defineProps<{
  modelValue: AccesosKpisIsoState;
  disabled?: boolean;
}>();

// Un solo botón que alterna: si ya está todo marcado, ofrece quitarlo.
const todoMarcado = computed(() => accesosKpisIsoCompletos(props.modelValue));
</script>

<template>
  <div v-if="modelValue" class="flex justify-end mb-2">
    <Button
      type="button"
      variant="outline"
      size="sm"
      :disabled="disabled"
      @click="marcarTodosAccesosKpisIso(modelValue, !todoMarcado)"
    >
      <X v-if="todoMarcado" class="h-4 w-4" />
      <CheckCheck v-else class="h-4 w-4" />
      {{ todoMarcado ? "Quitar todo" : "Marcar todo" }}
    </Button>
  </div>
  <div
    v-if="modelValue"
    class="scroll-tema w-full min-w-0 rounded-lg border bg-card overflow-x-auto"
  >
    <div class="min-w-max">
      <!-- Indicadores: 5 permisos por proceso -->
      <div
        class="grid grid-cols-[minmax(12rem,1fr)_repeat(5,6rem)] items-center gap-2 px-5 py-3 border-b bg-muted/40"
      >
        <span
          class="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >Proceso (Indicadores)</span
        >
        <span
          v-for="a in ACCIONES_DOCUMENTO"
          :key="a.key"
          class="text-xs font-semibold uppercase tracking-wide text-muted-foreground text-center"
        >
          {{ a.label }}
        </span>
      </div>

      <div
        v-for="proceso in PROCESOS_INDICADOR"
        :key="proceso"
        class="grid grid-cols-[minmax(12rem,1fr)_repeat(5,6rem)] items-center gap-2 px-5 py-3 border-b"
      >
        <span class="text-sm font-medium">{{
          PROCESO_INDICADOR_LABEL[proceso]
        }}</span>
        <div
          v-for="a in ACCIONES_DOCUMENTO"
          :key="a.key"
          class="flex justify-center"
        >
          <Checkbox
            :disabled="disabled"
            :model-value="modelValue.indicador[proceso][a.key]"
            @update:model-value="
              (v) => (modelValue.indicador[proceso][a.key] = v as boolean)
            "
          />
        </div>
      </div>

      <!-- ISO: los mismos 5 permisos, sin desglose por proceso -->
      <div
        class="grid grid-cols-[minmax(12rem,1fr)_repeat(5,6rem)] items-center gap-2 px-5 py-3 border-b bg-muted/40"
      >
        <span
          class="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >Documentación ISO</span
        >
        <span
          v-for="a in ACCIONES_DOCUMENTO"
          :key="a.key"
          class="text-xs font-semibold uppercase tracking-wide text-muted-foreground text-center"
        >
          {{ a.label }}
        </span>
      </div>

      <div
        class="grid grid-cols-[minmax(12rem,1fr)_repeat(5,6rem)] items-center gap-2 px-5 py-3 border-b"
      >
        <span class="text-sm font-medium"
          >ISO-SGC (documentación completa)</span
        >
        <div
          v-for="a in ACCIONES_DOCUMENTO"
          :key="a.key"
          class="flex justify-center"
        >
          <Checkbox
            :disabled="disabled"
            :model-value="modelValue.iso[a.key]"
            @update:model-value="(v) => (modelValue.iso[a.key] = v as boolean)"
          />
        </div>
      </div>

      <!-- Obsoleto: un solo flag, acopla ver + editar a propósito -->
      <div class="flex items-start gap-3 px-5 py-3 bg-muted/20">
        <Checkbox
          id="gestiona-obsoleto"
          :disabled="disabled"
          :model-value="modelValue.iso.gestionaObsoleto"
          class="mt-0.5"
          @update:model-value="
            (v) => (modelValue.iso.gestionaObsoleto = v as boolean)
          "
        />
        <label for="gestiona-obsoleto" class="cursor-pointer">
          <span class="text-sm font-medium">Carpeta Obsoleto</span>
          <span class="block text-xs text-muted-foreground">
            Permite ver y editar el histórico de ISO. No incluye descargar,
            adjuntar ni eliminar.
          </span>
        </label>
      </div>
    </div>
  </div>
</template>
