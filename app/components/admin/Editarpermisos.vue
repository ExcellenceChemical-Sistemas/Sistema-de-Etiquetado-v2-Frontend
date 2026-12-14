<script setup lang="ts">
import { reactive, watch, ref, computed } from "vue";
import { Copy, KeyRound, Loader2, ShieldCheck, Trash2, TriangleAlert, UserX, UserCheck } from "lucide-vue-next";
import Spinner from "~/components/ui/Spinner.vue";
import { useApi } from "~/composables/useApi";
import { useUsuarioActual } from "~/composables/useUsuarioActual";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "vue-sonner";
import {
  crearPermisosStateVacio,
  poblarPermisosState,
  permisosStateAArray,
  crearAccesosKpisIsoStateVacio,
  poblarAccesosKpisIsoState,
  accesosKpisIsoStateADto,
  type Usuario,
} from "~/utils/permisos";

const props = defineProps<{
  usuario: Usuario | null;
}>();

const open = defineModel<boolean>("open", { default: false });

const emit = defineEmits<{
  actualizado: [usuario: Usuario];
  eliminado: [usuarioId: number];
}>();

const permisosState = reactive(crearPermisosStateVacio());
const accesosKpisIsoState = reactive(crearAccesosKpisIsoStateVacio());
const guardando = ref(false);

// Refrigerio en minutos desde medianoche <-> "HH:mm" para los <input type="time">.
function minutosAHora(minutos: number | null | undefined): string {
  if (minutos == null) return "";
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function horaAMinutos(hora: string): number | null {
  if (!hora) return null;
  const [h = 0, m = 0] = hora.split(":").map(Number);
  return h * 60 + m;
}

const refrigerioInicio = ref("");
const refrigerioFin = ref("");
const guardandoRefrigerio = ref(false);

// Guardado independiente del flujo de permisos/accesos KPIs-ISO: aplica también a un usuario
// esAdmin (el botón "Guardar permisos" está oculto para admins, que no tienen permisos por
// módulo — pero sí pueden tener un refrigerio cargado).
async function guardarRefrigerio() {
  if (!props.usuario) return;
  guardandoRefrigerio.value = true;
  try {
    const api = useApi();
    await api.patch(`/usuarios/${props.usuario.id}/refrigerio`, {
      refrigerioInicioMinutos: horaAMinutos(refrigerioInicio.value),
      refrigerioFinMinutos: horaAMinutos(refrigerioFin.value),
    });
    toast.success("Refrigerio actualizado");
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? "No se pudo guardar el refrigerio");
  } finally {
    guardandoRefrigerio.value = false;
  }
}

const { esAdmin: soyAdmin, usuarioActual: usuarioLogueado } = useUsuarioActual();

/**
 * Quien abre el dialog es Admin de KPIs sin ser admin general: solo gestiona
 * accesos de KPIs/ISO. Los permisos por módulo no se muestran ni se mandan
 * (PATCH /usuarios/:id/permisos le daría 403).
 */
const soloKpisIso = computed(
  () => !soyAdmin.value && usuarioLogueado.value?.esAdminKpis === true,
);

// Solo el admin general elimina (DELETE /usuarios/:id es de EsAdminGuard), y
// nunca a sí mismo: el backend lo rechaza igual, acá solo se evita ofrecerlo.
const puedeEliminar = computed(
  () => soyAdmin.value && !!props.usuario && props.usuario.id !== usuarioLogueado.value?.id,
);

// Desactivar es la salida para quien no se puede eliminar por tener historial:
// pierde el acceso (el backend le responde 403) pero su historial queda. Es
// reversible, por eso no pide confirmación. `activoLocal` evita que el botón
// quede desactualizado: la lista reemplaza la fila pero `usuario` es la vieja.
const activoLocal = ref(true);
watch(
  () => props.usuario,
  (u) => {
    activoLocal.value = u?.activo !== false;
  },
  { immediate: true },
);
const cambiandoActivo = ref(false);

async function alternarActivo() {
  if (!props.usuario) return;
  const nuevo = !activoLocal.value;
  cambiandoActivo.value = true;
  try {
    const api = useApi();
    const { data } = await api.patch(`/usuarios/${props.usuario.id}/activo`, { activo: nuevo });
    activoLocal.value = nuevo;
    toast.success(nuevo ? "Usuario reactivado" : "Usuario desactivado");
    emit("actualizado", data.data);
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? "No se pudo cambiar el estado del usuario");
  } finally {
    cambiandoActivo.value = false;
  }
}

// Rol "Admin de KPIs": puede asignar accesos de KPIs/ISO a otros (no le da
// acceso propio al contenido). Lo da o lo quita solo el admin general
// (PATCH /usuarios/:id/rol-kpis es de EsAdminGuard) y se guarda al marcarlo,
// aparte de "Guardar permisos", igual que Desactivar.
const puedeCambiarRolKpis = computed(() => soyAdmin.value && !!props.usuario && !props.usuario.esAdmin);
const esAdminKpisLocal = ref(false);
watch(
  () => props.usuario,
  (u) => {
    esAdminKpisLocal.value = u?.esAdminKpis === true;
  },
  { immediate: true },
);
const cambiandoRolKpis = ref(false);

async function cambiarRolKpis(valor: boolean) {
  if (!props.usuario) return;
  cambiandoRolKpis.value = true;
  try {
    const api = useApi();
    await api.patch(`/usuarios/${props.usuario.id}/rol-kpis`, { esAdminKpis: valor });
    esAdminKpisLocal.value = valor;
    toast.success(valor ? "Ahora es Admin de KPIs" : "Ya no es Admin de KPIs");
    // la respuesta trae solo el rol: se completa la fila que ya tiene la lista
    emit("actualizado", { ...props.usuario, esAdminKpis: valor });
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? "No se pudo cambiar el rol");
  } finally {
    cambiandoRolKpis.value = false;
  }
}

// Enlace para que el usuario elija una contraseña nueva cuando el correo de "olvidé mi
// contraseña" no le llega. El backend no manda nada: devuelve el enlace y el admin lo pasa
// (WhatsApp, en persona). Quien lo tenga puede entrar a esa cuenta, así que no se guarda:
// se borra al cerrar el diálogo, y generar otro deja sin efecto el anterior.
const enlaceOpen = ref(false);
const enlaceRecuperacion = ref("");
const generandoEnlace = ref(false);
watch(enlaceOpen, (abierto) => {
  if (!abierto) enlaceRecuperacion.value = "";
});
watch(open, (abierto) => {
  if (!abierto) enlaceOpen.value = false;
});

async function generarEnlace() {
  if (!props.usuario) return;
  generandoEnlace.value = true;
  try {
    const api = useApi();
    const { data } = await api.post(`/usuarios/${props.usuario.id}/enlace-recuperacion`);
    enlaceRecuperacion.value = data.data.enlace;
  } catch (e: any) {
    toast.error(e?.response?.data?.message ?? "No se pudo generar el enlace");
  } finally {
    generandoEnlace.value = false;
  }
}

async function copiarEnlace() {
  try {
    await navigator.clipboard.writeText(enlaceRecuperacion.value);
    toast.success("Enlace copiado");
  } catch {
    toast.error("No se pudo copiar: seleccioná el enlace y copialo a mano");
  }
}

const confirmarEliminarOpen = ref(false);
const eliminando = ref(false);

async function eliminarUsuario() {
  if (!props.usuario) return;
  eliminando.value = true;
  try {
    const api = useApi();
    await api.delete(`/usuarios/${props.usuario.id}`);
    toast.success(`Usuario "${props.usuario.nombre}" eliminado`);
    emit("eliminado", props.usuario.id);
    confirmarEliminarOpen.value = false;
    open.value = false;
  } catch (e: any) {
    // 409: tiene historial (etiquetas, pedidos o archivos) y no se puede borrar
    toast.error(e?.response?.data?.message ?? "No se pudo eliminar el usuario");
    confirmarEliminarOpen.value = false;
  } finally {
    eliminando.value = false;
  }
}

/**
 * Los accesos NUNCA se leen de la fila de la lista: `GET /usuarios/lista-basica`
 * (la única que puede leer el Admin de KPIs) devuelve solo
 * {id, nombre, avatarUrl}, y tomar esa ausencia como "todo en false" hacía que
 * al guardar el PATCH le borrara los accesos reales al usuario — el service
 * hace deleteMany + createMany con exactamente lo que se le manda.
 *
 * Se piden siempre a GET /usuarios/:id/accesos-kpis-iso al abrir el diálogo.
 * `accesosCargados` se pone en true recién cuando esa respuesta llegó bien;
 * mientras tanto (cargando o error) el grid no se muestra y guardar está
 * bloqueado, así que no hay forma de mandar un estado vacío.
 */
const accesosCargados = ref(false);
const cargandoAccesos = ref(false);

/**
 * Igual que el contador de useUsuarioActual: si se cierra el diálogo y se abre
 * otro usuario antes de que responda el pedido anterior, la respuesta vieja se
 * descarta en vez de poblar el grid del usuario equivocado.
 */
let epocaAccesos = 0;

async function cargarAccesos(usuarioId: number) {
  const epoca = ++epocaAccesos;
  cargandoAccesos.value = true;
  accesosCargados.value = false;
  Object.assign(accesosKpisIsoState, crearAccesosKpisIsoStateVacio());

  try {
    const api = useApi();
    const { data } = await api.get(`/usuarios/${usuarioId}/accesos-kpis-iso`);
    if (epoca !== epocaAccesos) return;
    poblarAccesosKpisIsoState(accesosKpisIsoState, data.data);
    accesosCargados.value = true;
  } catch (e: any) {
    // 404, red caída, 403: se deja accesosCargados en false a propósito para
    // que se vea el aviso y no un grid vacío que parezca "no tiene accesos".
    if (epoca !== epocaAccesos) return;
    console.error("Error cargando los accesos de KPIs/ISO:", e);
    accesosCargados.value = false;
  } finally {
    if (epoca === epocaAccesos) cargandoAccesos.value = false;
  }
}

watch(
  () => [props.usuario, open.value] as const,
  ([usuario, isOpen]) => {
    if (usuario && isOpen) {
      Object.assign(permisosState, crearPermisosStateVacio());
      // la vista reducida de usuarios no trae permisos (el Admin de KPIs
      // tampoco los edita); los de verdad llegan con GET /usuarios
      poblarPermisosState(permisosState, usuario.permisos ?? []);
      // los accesos de KPIs/ISO siempre se piden aparte, nunca se leen de la fila
      cargarAccesos(usuario.id);
      refrigerioInicio.value = minutosAHora(usuario.refrigerioInicioMinutos);
      refrigerioFin.value = minutosAHora(usuario.refrigerioFinMinutos);
    }
  },
  { immediate: true },
);

async function guardar() {
  if (!props.usuario) return;
  // Segunda barrera además del botón deshabilitado: guardar sin los accesos
  // cargados equivale a borrárselos al usuario.
  if (!accesosCargados.value) {
    toast.error(
      "No se pudieron leer los accesos actuales de este usuario. No se guarda nada para no borrárselos.",
    );
    return;
  }
  guardando.value = true;
  try {
    const api = useApi();
    // /accesos-kpis-iso devuelve solo id/nombre/accesos (lo llama también el
    // Admin de KPIs, que no debe ver permisos de otros módulos): se mezcla con
    // la fila anterior para que la lista no muestre "0 módulo(s)" al volver.
    let usuarioActualizado: any = props.usuario;

    if (!soloKpisIso.value && !props.usuario.esAdmin) {
      const { data } = await api.patch(`/usuarios/${props.usuario.id}/permisos`, {
        permisos: permisosStateAArray(permisosState),
      });
      usuarioActualizado = { ...usuarioActualizado, ...data.data };
    }

    const { data } = await api.patch(
      `/usuarios/${props.usuario.id}/accesos-kpis-iso`,
      accesosKpisIsoStateADto(accesosKpisIsoState),
    );
    usuarioActualizado = { ...usuarioActualizado, ...data.data };

    toast.success(
      soloKpisIso.value ? "Accesos actualizados" : "Permisos actualizados",
    );
    emit("actualizado", usuarioActualizado);
    open.value = false;
  } catch (e: any) {
    toast.error(
      e?.response?.data?.message ?? "No se pudieron guardar los permisos",
    );
  } finally {
    guardando.value = false;
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-4xl p-0 gap-0">
      <DialogHeader class="px-6 pt-6 pb-4">
        <DialogTitle>{{ usuario?.nombre ?? "Usuario" }}</DialogTitle>
        <DialogDescription>
          {{
            soloKpisIso
              ? "Accesos a KPIs / Documentación ISO"
              : "Permisos por módulo"
          }}
        </DialogDescription>
      </DialogHeader>

      <ScrollArea class="max-h-[70vh] min-w-0 px-6">
        <div class="space-y-4 pb-6">
          <div
            v-if="usuario?.esAdmin"
            class="flex items-center gap-3 rounded-md border bg-primary/5 px-5 py-4 text-sm"
          >
            <ShieldCheck class="h-4 w-4 text-primary shrink-0" />
            <p>
              Este usuario es <strong>administrador</strong> y tiene acceso
              completo a todos los módulos. Los permisos por módulo no aplican.
            </p>
          </div>

          <AdminPermisosgrid
            v-if="!soloKpisIso"
            v-model="permisosState"
            :disabled="usuario?.esAdmin"
          />

          <div class="space-y-1.5 pt-2">
            <p class="text-sm font-medium">
              Accesos a KPIs / Documentación ISO
            </p>
            <label
              v-if="puedeCambiarRolKpis"
              class="flex items-start gap-3 rounded-md border px-4 py-3 text-sm"
            >
              <Checkbox
                class="mt-0.5"
                :model-value="esAdminKpisLocal"
                :disabled="cambiandoRolKpis"
                @update:model-value="(v) => cambiarRolKpis(v === true)"
              />
              <span>
                <span class="font-medium">Admin de KPIs</span>
                <span class="block text-xs text-muted-foreground">
                  Puede asignar estos accesos a los demás usuarios. No le da acceso propio a los
                  documentos: eso se marca abajo. Se guarda al marcarlo.
                </span>
              </span>
            </label>
            <div
              v-if="cargandoAccesos"
              class="flex items-center gap-3 rounded-md border bg-muted/30 px-5 py-4 text-sm text-muted-foreground"
            >
              <Spinner class="h-4 w-4 shrink-0" />
              <p>Cargando los accesos actuales de este usuario…</p>
            </div>
            <div
              v-else-if="!accesosCargados"
              class="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-5 py-4 text-sm"
            >
              <TriangleAlert class="h-4 w-4 text-destructive shrink-0 mt-0.5" />
              <p>
                No se pudieron leer los accesos actuales de este usuario, así
                que tampoco se pueden editar sin arriesgar borrarlos. Cerrá y
                volvé a abrir para reintentar.
              </p>
            </div>
            <AdminAccesoskpisiso v-else v-model="accesosKpisIsoState" />
          </div>

          <div v-if="soyAdmin" class="space-y-1.5 pt-2">
            <p class="text-sm font-medium">Refrigerio</p>
            <p class="text-xs text-muted-foreground">
              Se usa para no contarlo como hora hábil en la alerta de pedidos vencidos. Dejá los dos
              campos vacíos si este usuario no tiene un horario fijo cargado.
            </p>
            <div class="flex items-center gap-2">
              <Input v-model="refrigerioInicio" type="time" class="w-32" aria-label="Inicio del refrigerio" />
              <span class="text-sm text-muted-foreground">a</span>
              <Input v-model="refrigerioFin" type="time" class="w-32" aria-label="Fin del refrigerio" />
              <Button variant="outline" size="sm" :disabled="guardandoRefrigerio" @click="guardarRefrigerio">
                <Loader2 v-if="guardandoRefrigerio" class="h-4 w-4 animate-spin" />
                Guardar refrigerio
              </Button>
            </div>
          </div>
        </div>
      </ScrollArea>

      <DialogFooter class="px-6 py-4 border-t gap-2">
        <Button
          v-if="puedeEliminar"
          variant="ghost"
          class="text-destructive hover:text-destructive sm:mr-auto"
          :disabled="guardando"
          @click="confirmarEliminarOpen = true"
        >
          <Trash2 class="h-4 w-4" />
          Eliminar usuario
        </Button>
        <Button
          v-if="puedeEliminar"
          variant="ghost"
          :disabled="guardando || cambiandoActivo"
          @click="alternarActivo"
        >
          <UserCheck v-if="!activoLocal" class="h-4 w-4" />
          <UserX v-else class="h-4 w-4" />
          {{ activoLocal ? "Desactivar" : "Reactivar" }}
        </Button>
        <Button
          v-if="puedeEliminar && activoLocal"
          variant="ghost"
          :disabled="guardando"
          @click="enlaceOpen = true"
        >
          <KeyRound class="h-4 w-4" />
          Enlace de contraseña
        </Button>
        <Button variant="outline" :disabled="guardando" @click="open = false"
          >Cerrar</Button
        >
        <Button
          v-if="soloKpisIso || !usuario?.esAdmin"
          :disabled="guardando || cargandoAccesos || !accesosCargados"
          @click="guardar"
        >
          <Loader2 v-if="guardando" class="h-4 w-4 animate-spin" />
          {{ soloKpisIso ? "Guardar accesos" : "Guardar permisos" }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <Dialog v-model:open="enlaceOpen">
    <DialogContent class="min-w-0">
      <DialogHeader>
        <DialogTitle>Enlace para cambiar la contraseña de {{ usuario?.nombre }}</DialogTitle>
        <DialogDescription>
          Sirve cuando el correo de "¿Olvidaste tu contraseña?" no le llega. No se manda ningún
          correo: copiás el enlace y se lo pasás vos. Vale una sola vez y vence en poco tiempo
          (1 hora, salvo que Supabase tenga otro plazo).
        </DialogDescription>
      </DialogHeader>

      <div v-if="enlaceRecuperacion" class="min-w-0 space-y-3">
        <div class="flex min-w-0 gap-2">
          <Input
            :model-value="enlaceRecuperacion"
            readonly
            class="min-w-0 flex-1 font-mono text-xs"
            aria-label="Enlace para cambiar la contraseña"
            @focus="(e: FocusEvent) => (e.target as HTMLInputElement).select()"
          />
          <Button variant="outline" @click="copiarEnlace">
            <Copy class="h-4 w-4" />
            Copiar
          </Button>
        </div>
        <p class="flex items-start gap-2 text-sm">
          <TriangleAlert class="h-4 w-4 text-destructive shrink-0 mt-0.5" />
          Quien tenga este enlace puede entrar a la cuenta: mandáselo solo a esa persona y por un
          chat privado. Si generás otro, este deja de servir.
        </p>
      </div>
      <p v-else class="text-sm">
        Queda registrado en el historial que generaste el enlace (el enlace en sí no se guarda).
      </p>

      <DialogFooter class="gap-2">
        <Button variant="outline" :disabled="generandoEnlace" @click="enlaceOpen = false">
          {{ enlaceRecuperacion ? "Listo" : "Cancelar" }}
        </Button>
        <Button v-if="!enlaceRecuperacion" :disabled="generandoEnlace" @click="generarEnlace">
          <Loader2 v-if="generandoEnlace" class="h-4 w-4 animate-spin" />
          Generar enlace
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <Dialog v-model:open="confirmarEliminarOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>¿Eliminar a {{ usuario?.nombre }}?</DialogTitle>
        <DialogDescription>
          Se borra su cuenta y todos sus permisos. Esta acción no se puede
          deshacer. Si el usuario ya imprimió etiquetas, cargó pedidos o subió
          archivos, no se va a poder eliminar.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter class="gap-2">
        <Button
          variant="outline"
          :disabled="eliminando"
          @click="confirmarEliminarOpen = false"
        >
          Cancelar
        </Button>
        <Button variant="destructive" :disabled="eliminando" @click="eliminarUsuario">
          <Loader2 v-if="eliminando" class="h-4 w-4 animate-spin" />
          Eliminar
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
