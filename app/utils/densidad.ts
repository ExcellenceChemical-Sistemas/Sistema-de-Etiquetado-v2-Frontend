// Calculadora de densidad de "Generar etiqueta": con el volumen que se pide,
// lo que pesa el envase vacío y lo que pesa lleno, da el peso neto y la
// densidad (g/mL, que es lo mismo que kg/L).

export type UnidadVolumen = "L" | "ML";
export type UnidadPeso = "GR" | "KG";

export interface DatosDensidad {
  volumen: string;
  unidadVolumen: UnidadVolumen;
  envase: string;
  // Cada peso con su unidad: el envase vacío suele pesarse en gramos y el
  // lleno en kilos.
  unidadEnvase: UnidadPeso;
  total: string;
  unidadTotal: UnidadPeso;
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

function aGramos(valor: number, unidad: UnidadPeso): number {
  return unidad === "KG" ? valor * 1000 : valor;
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
  const envaseGramos = aGramos(envase, datos.unidadEnvase);
  const totalGramos = aGramos(total, datos.unidadTotal);
  if (totalGramos <= envaseGramos) {
    return {
      estado: "error",
      mensaje: "El envase lleno tiene que pesar más que el vacío (revisá las unidades)",
    };
  }

  const mililitros = datos.unidadVolumen === "L" ? volumen * 1000 : volumen;
  const netoGramos = totalGramos - envaseGramos;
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
