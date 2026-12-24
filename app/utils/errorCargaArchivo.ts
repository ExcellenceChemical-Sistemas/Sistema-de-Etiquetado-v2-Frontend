// Del mensaje de un error al cargar un archivo de la app ("Failed to fetch
// dynamically imported module: https://…/_nuxt/C_sEuJn8.js", "Unable to preload
// CSS for /_nuxt/entry.css"), saca la dirección del archivo que falló. Solo
// devuelve archivos de /_nuxt/ del mismo sitio: es lo único que se vuelve a pedir.
export function archivoQueFallo(mensaje: string, origen: string): string | null {
  const encontrado = mensaje.match(/(https?:\/\/[^\s'"]+|\/_nuxt\/[^\s'"]+)/);
  if (!encontrado) return null;
  let url: URL;
  try {
    url = new URL(encontrado[1]!, origen);
  } catch {
    return null;
  }
  if (url.origin !== origen || !url.pathname.startsWith("/_nuxt/")) return null;
  return url.href;
}
