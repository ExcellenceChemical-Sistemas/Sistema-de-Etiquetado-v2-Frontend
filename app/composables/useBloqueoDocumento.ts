import { onMounted, onBeforeUnmount, toValue, type MaybeRefOrGetter } from "vue";

type TeclaPresionada = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey">;

/**
 * Ctrl/Cmd+P (imprimir) y Ctrl/Cmd+S (guardar como). Con o sin Shift: en
 * algunos navegadores Ctrl+Shift+P/S abre el mismo diálogo, y `key` llega en
 * mayúscula, de ahí el toLowerCase.
 */
export function esAtajoBloqueado(e: TeclaPresionada): boolean {
  if (!e.ctrlKey && !e.metaKey) return false;
  const tecla = e.key.toLowerCase();
  return tecla === "p" || tecla === "s";
}

/**
 * Fase 2: mientras hay un documento abierto en un visor propio se bloquean
 * Ctrl/Cmd+P, Ctrl/Cmd+S y el menú contextual. Lo comparten el visor de PDF y
 * el de Word para que la regla no se duplique y no se les vaya divergiendo.
 *
 * `activo` decide si el bloqueo corre: el visor de PDF lo prende solo para
 * quien tiene "ver" sin "descargar" — a quien puede descargar el archivo no
 * tiene sentido impedirle imprimirlo. Se lee en cada evento (no al montar),
 * así que si el permiso cambia con el visor abierto (plugin
 * refrescar-permisos) el bloqueo lo sigue sin recargar. Por defecto `true`:
 * olvidarse de pasarlo deja el documento protegido, no expuesto.
 *
 * Es un DISUASIVO, no una protección: el menú del navegador, DevTools, una
 * captura de pantalla y sobre todo la URL firmada de Supabase que se ve en la
 * pestaña Network siguen disponibles. Cerrar eso de verdad es trabajo de
 * backend (URLs de vida corta o servir los bytes por un endpoint propio).
 */
export function useBloqueoDocumento(activo: MaybeRefOrGetter<boolean> = true) {
  function bloquearAtajos(e: KeyboardEvent) {
    if (!toValue(activo) || !esAtajoBloqueado(e)) return;
    e.preventDefault();
    e.stopPropagation();
  }

  function bloquearMenuContextual(e: MouseEvent) {
    if (!toValue(activo)) return;
    e.preventDefault();
  }

  onMounted(() => {
    // en captura, para adelantarse a cualquier otro handler de la página
    document.addEventListener("keydown", bloquearAtajos, true);
    document.addEventListener("contextmenu", bloquearMenuContextual);
  });

  onBeforeUnmount(() => {
    document.removeEventListener("keydown", bloquearAtajos, true);
    document.removeEventListener("contextmenu", bloquearMenuContextual);
  });
}
