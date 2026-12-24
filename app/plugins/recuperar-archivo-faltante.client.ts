import { archivoQueFallo } from "~/utils/errorCargaArchivo";

// Si alguien abre el sistema justo mientras Cloudflare publica una versión
// nueva, un archivo de /_nuxt/ puede responder 404 por unos segundos. Cloudflare
// manda ese 404 con el mismo `cache-control: max-age=31536000, immutable` que los
// archivos de verdad (sale de `_headers`), así que el navegador lo guarda y lo
// sigue usando aunque se recargue la página: queda "500 — Failed to fetch
// dynamically imported module" hasta que se borra la caché a mano.
//
// Ante ese error se vuelve a pedir el archivo salteando la caché
// (`cache: 'reload'` reemplaza el 404 guardado por la respuesta nueva) y después
// se recarga la página en la ruta a la que se iba. `reloadNuxtApp` no repite la
// recarga sobre la misma ruta antes de 10 s, así que si el archivo de verdad falta
// no entra en un bucle. Por eso `emitRouteChunkError` es 'manual' en
// nuxt.config.ts: la recarga automática de Nuxt no espera a reemplazar el 404.
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter();
  let destino: string | null = null;
  let recuperando = false;

  router.beforeEach((to) => {
    destino = to.fullPath;
  });
  router.afterEach(() => {
    destino = null;
  });

  nuxtApp.hook("app:chunkError", async ({ error }) => {
    if (recuperando) return;
    recuperando = true;
    const mensaje = error instanceof Error ? error.message : String(error ?? "");
    const url = archivoQueFallo(mensaje, window.location.origin);
    if (url) {
      try {
        await fetch(url, { cache: "reload" });
      } catch {
        // Sin red: igual se intenta recargar.
      }
    }
    reloadNuxtApp({ path: destino ?? router.currentRoute.value.fullPath });
  });
});
