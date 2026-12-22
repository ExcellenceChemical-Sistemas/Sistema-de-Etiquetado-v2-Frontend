<script setup lang="ts">
import { CheckCheck, Clock } from "@lucide/vue";
import { formatFechaHora } from "~/utils/fechaHora";
import { textoLectura, type DocumentoVigente } from "~/utils/listaMaestra";

/**
 * Quiénes confirmaron haber leído un documento vigente de ISO y quiénes faltan.
 * Lo tienen que leer quienes hoy lo ven por su acceso a ISO (el admin general no
 * cuenta salvo que tenga uno asignado). Solo lectura: confirmar es de cada uno.
 */
defineProps<{ documento: DocumentoVigente | null }>();
const open = defineModel<boolean>("open", { default: false });
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Lectura del documento</DialogTitle>
        <DialogDescription class="break-words">
          {{ documento?.nombre }}
          <span v-if="documento?.lectura.requeridos" class="block pt-1">
            Lo leyeron {{ textoLectura(documento.lectura) }} personas que lo tienen que leer.
          </span>
        </DialogDescription>
      </DialogHeader>

      <div v-if="documento" class="scroll-tema max-h-[60vh] space-y-4 overflow-y-auto pr-1">
        <section>
          <h3 class="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
            <Clock class="h-4 w-4 text-amber-700 dark:text-amber-300" />
            Falta leer ({{ documento.lectura.pendientes.length }})
          </h3>
          <p v-if="!documento.lectura.pendientes.length" class="text-sm text-muted-foreground">
            {{ documento.lectura.requeridos ? "Nadie: lo leyeron todos." : "Nadie lo tiene que leer: ninguna persona tiene acceso a ISO." }}
          </p>
          <ul v-else class="space-y-1 text-sm">
            <li v-for="p in documento.lectura.pendientes" :key="p.id">{{ p.nombre }}</li>
          </ul>
        </section>
        <section>
          <h3 class="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
            <CheckCheck class="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
            Lo leyeron ({{ documento.lectura.confirmaciones.length }})
          </h3>
          <p v-if="!documento.lectura.confirmaciones.length" class="text-sm text-muted-foreground">
            Nadie confirmó todavía.
          </p>
          <ul v-else class="space-y-1 text-sm">
            <li
              v-for="c in documento.lectura.confirmaciones"
              :key="c.usuarioId"
              class="flex justify-between gap-3"
            >
              <span class="truncate">{{ c.usuarioNombre }}</span>
              <span class="shrink-0 tabular-nums text-muted-foreground">{{ formatFechaHora(c.leidoEn) }}</span>
            </li>
          </ul>
        </section>
      </div>
    </DialogContent>
  </Dialog>
</template>
