<script setup lang="ts">
import { computed, ref } from "vue";
import { ArrowDownToLine, Calculator } from "@lucide/vue";
import {
  calcularDensidad,
  formatearNumero,
  type UnidadPeso,
  type UnidadVolumen,
} from "~/utils/densidad";

// Con el volumen que piden y lo que pesa el envase vacío y lleno, calcula el
// peso neto y la densidad del insumo. "Usar en la etiqueta" pasa el volumen y
// el peso total a los campos de cantidad neta y peso bruto.
const emit = defineEmits<{
  usar: [
    valores: {
      cantidadNeta: string;
      unidadNeta: UnidadVolumen;
      pesoBruto: string;
      unidadBruto: UnidadPeso;
    },
  ];
}>();

const volumen = ref("");
const unidadVolumen = ref<UnidadVolumen>("L");
const envase = ref("");
const unidadEnvase = ref<UnidadPeso>("GR");
const total = ref("");
const unidadTotal = ref<UnidadPeso>("KG");

const resultado = computed(() =>
  calcularDensidad({
    volumen: volumen.value,
    unidadVolumen: unidadVolumen.value,
    envase: envase.value,
    unidadEnvase: unidadEnvase.value,
    total: total.value,
    unidadTotal: unidadTotal.value,
  }),
);

// El peso neto se muestra en la unidad del envase lleno.
const unidadNetoTexto = computed(() => (unidadTotal.value === "KG" ? "kg" : "g"));

function usarEnEtiqueta() {
  if (resultado.value.estado !== "ok") return;
  emit("usar", {
    cantidadNeta: volumen.value.trim().replace(",", "."),
    unidadNeta: unidadVolumen.value,
    pesoBruto: total.value.trim().replace(",", "."),
    unidadBruto: unidadTotal.value,
  });
}

function limpiar() {
  volumen.value = "";
  envase.value = "";
  total.value = "";
}
</script>

<template>
  <Card class="gap-4 py-5">
    <CardHeader class="px-6">
      <div class="flex items-center gap-2">
        <Calculator class="h-5 w-5 text-primary" />
        <CardTitle class="text-base">Calculadora de densidad</CardTitle>
      </div>
      <CardDescription>
        Pesá el envase vacío y lleno con el volumen que te piden: la diferencia es el
        peso neto, y dividido por el volumen da la densidad.
      </CardDescription>
    </CardHeader>

    <CardContent class="grid grid-cols-1 gap-4 px-6 md:grid-cols-3">
      <div class="space-y-1.5">
        <Label for="densidadVolumen">Volumen pedido</Label>
        <div class="flex gap-2">
          <Input
            id="densidadVolumen"
            v-model="volumen"
            placeholder="Ej. 1"
            inputmode="decimal"
            class="h-11 min-w-0 flex-1 text-base"
          />
          <Select v-model="unidadVolumen">
            <SelectTrigger
              aria-label="Unidad del volumen"
              class="w-24 shrink-0 text-base data-[size=default]:h-11"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="L">L</SelectItem>
              <SelectItem value="ML">ML</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div class="space-y-1.5">
        <Label for="densidadEnvase">Envase vacío</Label>
        <div class="flex gap-2">
          <Input
            id="densidadEnvase"
            v-model="envase"
            placeholder="Ej. 133"
            inputmode="decimal"
            class="h-11 min-w-0 flex-1 text-base"
          />
          <Select v-model="unidadEnvase">
            <SelectTrigger
              aria-label="Unidad del envase vacío"
              class="w-24 shrink-0 text-base data-[size=default]:h-11"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="GR">GR</SelectItem>
              <SelectItem value="KG">KG</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div class="space-y-1.5">
        <Label for="densidadTotal">Envase lleno (total)</Label>
        <div class="flex gap-2">
          <Input
            id="densidadTotal"
            v-model="total"
            placeholder="Ej. 899"
            inputmode="decimal"
            class="h-11 min-w-0 flex-1 text-base"
          />
          <Select v-model="unidadTotal">
            <SelectTrigger
              aria-label="Unidad del envase lleno"
              class="w-24 shrink-0 text-base data-[size=default]:h-11"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="GR">GR</SelectItem>
              <SelectItem value="KG">KG</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </CardContent>

    <CardFooter class="flex flex-col items-stretch gap-3 border-t px-6 !pt-4 sm:flex-row sm:items-center">
      <div class="flex-1" aria-live="polite">
        <p v-if="resultado.estado === 'incompleto'" class="text-sm text-muted-foreground">
          Completá los tres datos para ver la densidad.
        </p>
        <p v-else-if="resultado.estado === 'error'" class="text-sm text-destructive">
          {{ resultado.mensaje }}
        </p>
        <div v-else class="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <p class="text-sm">
            Peso neto:
            <span class="font-semibold">
              {{ formatearNumero(resultado.netoGramos / (unidadTotal === "KG" ? 1000 : 1), 3) }}
              {{ unidadNetoTexto }}
            </span>
          </p>
          <p class="text-sm">
            Densidad:
            <span class="text-lg font-semibold">
              {{ formatearNumero(resultado.densidad, 3) }} g/mL
            </span>
            <span class="text-muted-foreground">(= kg/L)</span>
          </p>
        </div>
      </div>
      <div class="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          :disabled="resultado.estado !== 'ok'"
          @click="usarEnEtiqueta"
        >
          <ArrowDownToLine class="mr-2 h-4 w-4" />
          Usar en la etiqueta
        </Button>
        <Button type="button" variant="outline" @click="limpiar">Limpiar</Button>
      </div>
    </CardFooter>
  </Card>
</template>
