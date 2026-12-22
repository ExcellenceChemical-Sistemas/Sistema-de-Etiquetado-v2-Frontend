<script setup lang="ts">
import { ref } from "vue";
import { Loader2, Trash2 } from "@lucide/vue";
import { toast } from "vue-sonner";
import { useCarpetas } from "~/composables/useCarpetas";

/**
 * Deshace un "Crear año" hecho por error. pages/kpis/index.vue lo muestra solo a
 * esAdmin y solo en el año más nuevo cuando hay otro; el backend vuelve a
 * chequear todo y además se niega si alguien ya trabajó en ese año.
 */
const props = defineProps<{ anio: number }>();
const emit = defineEmits<{ eliminado: [] }>();

const { eliminarAnio } = useCarpetas();
const open = ref(false);
const eliminando = ref(false);

async function eliminar() {
  eliminando.value = true;
  try {
    const r = await eliminarAnio(props.anio);
    toast.success(`Año ${r.anio} eliminado`);
    open.value = false;
    emit("eliminado");
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? "No se pudo eliminar el año");
  } finally {
    eliminando.value = false;
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <Button variant="ghost" size="sm" class="text-destructive hover:text-destructive">
        <Trash2 class="h-4 w-4" />
        Eliminar año
      </Button>
    </DialogTrigger>
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>¿Eliminar el año {{ anio }}?</DialogTitle>
        <DialogDescription>
          Sirve para deshacer un "Crear año" hecho por error. Se borran las carpetas
          de indicadores y la carpeta ISO-SGC-{{ anio }}, con las copias de los
          documentos ISO que se hicieron al crearlo. Los originales del año anterior
          no se tocan.
        </DialogDescription>
      </DialogHeader>
      <p class="text-sm text-muted-foreground">
        Si alguien ya subió, revisó o pasó a Obsoleto algún documento en {{ anio }},
        el sistema no lo va a dejar eliminar.
      </p>
      <DialogFooter class="gap-2">
        <Button variant="outline" :disabled="eliminando" @click="open = false">
          Cancelar
        </Button>
        <Button variant="destructive" :disabled="eliminando" @click="eliminar">
          <Loader2 v-if="eliminando" class="h-4 w-4 animate-spin" />
          Eliminar {{ anio }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
