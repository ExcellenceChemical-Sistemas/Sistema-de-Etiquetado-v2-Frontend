<script setup lang="ts">
import { validarPasswordNueva } from "~/utils/password";

definePageMeta({ layout: "auth" });

const nuevaPassword = ref("");
const confirmarPassword = ref("");
const error = ref("");
const listo = ref(false);
const cargando = ref(false);
const { actualizarPassword, verificarEnlaceRecuperacion } = useAuth();
const router = useRouter();
const route = useRoute();

// El correo trae ?token_hash=...&type=recovery: se canjea por una sesión antes de mostrar el
// formulario. Los enlaces viejos (#access_token=..., de antes de cambiar la plantilla) los sigue
// tomando supabase-js solo, así que sin token_hash no se hace nada.
const verificando = ref(false);
const enlaceInvalido = ref(false);
onMounted(async () => {
  const tokenHash = route.query.token_hash;
  if (typeof tokenHash !== "string" || !tokenHash) return;
  verificando.value = true;
  try {
    await verificarEnlaceRecuperacion(tokenHash);
  } catch {
    enlaceInvalido.value = true;
  } finally {
    verificando.value = false;
    // El token es de un solo uso: no se deja en la barra ni en el historial.
    await router.replace({ path: route.path });
  }
});

const onSubmit = async () => {
  error.value = "";
  if (nuevaPassword.value !== confirmarPassword.value) {
    error.value = "Las contraseñas no coinciden";
    return;
  }
  const problema = validarPasswordNueva(nuevaPassword.value);
  if (problema) {
    error.value = problema;
    return;
  }

  cargando.value = true;
  try {
    await actualizarPassword(nuevaPassword.value);
    listo.value = true;
    setTimeout(() => router.push("/login"), 2000);
  } catch (e: any) {
    error.value = e?.message ?? "No se pudo actualizar la contraseña";
  } finally {
    cargando.value = false;
  }
};
</script>

<template>
  <Card class="w-full max-w-sm">
    <CardHeader>
      <CardTitle>Nueva contraseña</CardTitle>
      <CardDescription
        >Elegí una contraseña nueva para tu cuenta</CardDescription
      >
    </CardHeader>
    <CardContent>
      <div v-if="verificando" class="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner class="size-4" />
        Verificando el enlace...
      </div>

      <div v-else-if="enlaceInvalido" class="space-y-3 text-sm">
        <p class="text-destructive">
          El enlace venció o ya se usó. Pedí uno nuevo y abrilo apenas te llegue.
        </p>
        <NuxtLink
          to="/olvide-password"
          class="underline underline-offset-4 hover:text-foreground"
        >
          Pedir un enlace nuevo
        </NuxtLink>
      </div>

      <div v-else-if="listo" class="text-sm text-muted-foreground">
        Contraseña actualizada. Redirigiendo al login...
      </div>

      <form v-else @submit.prevent="onSubmit" class="space-y-4">
        <div class="space-y-2">
          <Label for="nueva">Nueva contraseña</Label>
          <Input id="nueva" v-model="nuevaPassword" type="password" required />
        </div>
        <div class="space-y-2">
          <Label for="confirmar">Confirmar contraseña</Label>
          <Input
            id="confirmar"
            v-model="confirmarPassword"
            type="password"
            required
          />
        </div>
        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
        <Button type="submit" :disabled="cargando" class="w-full">
          <Spinner v-if="cargando" class="mr-2 size-4" />
          {{ cargando ? "Guardando..." : "Actualizar contraseña" }}
        </Button>
      </form>

      <div class="mt-4 text-center text-sm text-muted-foreground">
        <NuxtLink
          to="/login"
          class="underline underline-offset-4 hover:text-foreground"
        >
          Volver a iniciar sesión
        </NuxtLink>
      </div>
    </CardContent>
  </Card>
</template>
