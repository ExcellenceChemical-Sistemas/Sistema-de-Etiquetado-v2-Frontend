// Calculadora de densidad de "Generar etiqueta": con el volumen que se pide,
// lo que pesa el envase vacío y lo que pesa lleno, da el peso neto y la
// densidad (g/mL, que es lo mismo que kg/L).

export type UnidadVolumen = "L" | "ML";
export type UnidadPeso = "GR" | "KG";

export interface DatosDensidad {
  volumen: string;
  unidadVolumen: UnidadVolumen;
  envase: string;
  total: string;
  unidadPeso: UnidadPeso;
}

export type ResultadoDensidad =
  | { estado: "incompleto" }
  | { estado: "error"; mensaje: string }
  | { estado: "ok"; netoGramos: number; mililitros: number; densidad: number };

// Acepta punto o coma decimal ("0.5", "0,5"), como los campos de peso de la
// etiqueta. Vacío o mal escrito = null.
export function leerNumero(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(limpio)) return null;
  return Number(limpio);
}

export function calcularDensidad(datos: DatosDensidad): ResultadoDensidad {
  const textos = [datos.volumen, datos.envase, datos.total];
  if (textos.some((t) => t.trim() === "")) return { estado: "incompleto" };

  const volumen = leerNumero(datos.volumen);
  const envase = leerNumero(datos.envase);
  const total = leerNumero(datos.total);
  if (volumen === null || envase === null || total === null) {
    return { estado: "error", mensaje: "Escribí solo números (ej. 899 o 0.5)" };
  }
  if (volumen <= 0) {
    return { estado: "error", mensaje: "El volumen tiene que ser mayor a 0" };
  }
  if (total <= envase) {
    return {
      estado: "error",
      mensaje: "El peso total tiene que ser mayor que el del envase vacío",
    };
  }

  const aGramos = datos.unidadPeso === "KG" ? 1000 : 1;
  const mililitros = datos.unidadVolumen === "L" ? volumen * 1000 : volumen;
  const netoGramos = (total - envase) * aGramos;
  return {
    estado: "ok",
    netoGramos,
    mililitros,
    densidad: netoGramos / mililitros,
  };
}

// 0.766 → "0.766". Punto decimal, como el resto de la pantalla.
export function formatearNumero(valor: number, decimales: number): string {
  return Number(valor.toFixed(decimales)).toString();
}
