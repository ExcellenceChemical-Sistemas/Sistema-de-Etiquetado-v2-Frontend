// utils/aniosKpis.ts
//
// Las raíces de KPIs/ISO no tienen una columna `anio`: el año va en el nombre
// ("2026" para KPIS, "ISO-SGC-2026" para ISO), igual que en el backend
// (estructura-anual.ts, nombreRaizKpis / nombreRaizIso).

type Raiz = { nombre: string; modulo: 'KPIS' | 'ISO' }

/** Año de una carpeta raíz, o null si el nombre no sigue el esquema. */
export function anioDeRaiz(raiz: Raiz): number | null {
  const m =
    raiz.modulo === 'KPIS'
      ? /^(\d{4})$/.exec(raiz.nombre.trim())
      : /^ISO-SGC-(\d{4})$/.exec(raiz.nombre.trim())
  return m ? Number(m[1]) : null
}

/** Años que ya tienen al menos una de sus dos raíces, de menor a mayor y sin repetir. */
export function aniosExistentes(raices: Raiz[]): number[] {
  const anios = new Set<number>()
  for (const r of raices) {
    const anio = anioDeRaiz(r)
    if (anio !== null) anios.add(anio)
  }
  return [...anios].sort((a, b) => a - b)
}

/**
 * Qué año proponer al crear uno nuevo, y de cuál copiar los documentos ISO:
 * el siguiente al último existente. Sin años previos no hay de dónde copiar
 * (el backend daría 404), así que `origen` queda en null.
 */
export function anioSugerido(
  raices: Raiz[],
  hoy = new Date(),
): { anio: number; origen: number | null } {
  const anios = aniosExistentes(raices)
  if (anios.length === 0) return { anio: hoy.getFullYear(), origen: null }
  const ultimo = anios[anios.length - 1]!
  return { anio: ultimo + 1, origen: ultimo }
}

/** Las dos raíces de un mismo año, para mostrarlas juntas en /kpis. */
export interface AnioRaices<T extends Raiz> {
  anio: number
  kpis: T | null
  iso: T | null
}

/**
 * Agrupa las raíces por año, del más nuevo al más viejo, con KPIs e ISO de cada
 * año lado a lado (ordenadas solo por nombre quedaban "2026, 2027, ISO-SGC-2026…"
 * y los años se mezclaban). Lo que no sigue el esquema va aparte, en `otras`.
 */
export function agruparRaicesPorAnio<T extends Raiz>(
  raices: T[],
): { anios: AnioRaices<T>[]; otras: T[] } {
  const porAnio = new Map<number, AnioRaices<T>>()
  const otras: T[] = []
  for (const r of raices) {
    const anio = anioDeRaiz(r)
    if (anio === null) {
      otras.push(r)
      continue
    }
    const grupo = porAnio.get(anio) ?? { anio, kpis: null, iso: null }
    if (r.modulo === 'KPIS') grupo.kpis = r
    else grupo.iso = r
    porAnio.set(anio, grupo)
  }
  return {
    anios: [...porAnio.values()].sort((a, b) => b.anio - a.anio),
    otras,
  }
}
