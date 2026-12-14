// utils/hojaExcel.ts
//
// Convierte una hoja de ExcelJS en un modelo plano de tabla para VisorExcel.vue:
// texto ya formateado, celdas combinadas como colspan/rowspan y un estilo CSS
// por celda. Vive aparte del componente para poder probarlo sin Nuxt.
//
// Es una VISTA PREVIA: muestra valores (los resultados guardados de las
// fórmulas), formato básico y celdas combinadas. No dibuja gráficos, imágenes
// ni formato condicional — ExcelJS no los interpreta.
import type { Cell, CellValue, Worksheet } from 'exceljs'

export interface CeldaVista {
  texto: string
  colspan: number
  rowspan: number
  estilo: Record<string, string>
}

export interface HojaVista {
  nombre: string
  /** Número real (1 = A) de cada columna visible, para el encabezado. */
  columnas: number[]
  /** Número real de cada fila visible, para el encabezado. */
  numerosFila: number[]
  /** Ancho en px de cada columna visible. */
  anchos: number[]
  /** `null` = celda tapada por una combinada que empieza antes. */
  filas: (CeldaVista | null)[][]
  /** Alto en px de cada fila visible, o null si usa el alto por defecto. */
  altos: (number | null)[]
  /** La hoja tenía más filas/columnas de las que se muestran. */
  recortada: boolean
}

export const MAX_FILAS = 1000
export const MAX_COLUMNAS = 60

const ANCHO_DEFECTO = 8.43 // en "caracteres", lo que usa Excel

/** Ancho de columna de Excel (caracteres) a px, la misma aproximación que usa Excel a 100%. */
export function anchoEnPx(ancho?: number): number {
  return Math.round((ancho ?? ANCHO_DEFECTO) * 7 + 5)
}

/** "FFRRGGBB" → "#RRGGBB". Los colores de tema (sin argb) se ignoran. */
export function colorCss(argb?: string): string | undefined {
  if (!argb || !/^[0-9a-f]{8}$/i.test(argb)) return undefined
  return `#${argb.slice(2)}`
}

/** "B3" → { fila: 3, col: 2 } */
function coordenadas(direccion: string): { fila: number; col: number } {
  const m = /^([A-Z]+)(\d+)$/.exec(direccion.replace(/\$/g, ''))
  if (!m) throw new Error(`Dirección inválida: ${direccion}`)
  let col = 0
  for (const letra of m[1]!) col = col * 26 + (letra.charCodeAt(0) - 64)
  return { fila: Number(m[2]), col }
}

function fechaUtc(fecha: Date, conHora: boolean): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const dia = `${p(fecha.getUTCDate())}/${p(fecha.getUTCMonth() + 1)}/${fecha.getUTCFullYear()}`
  return conHora ? `${dia} ${p(fecha.getUTCHours())}:${p(fecha.getUTCMinutes())}` : dia
}

/** Literales del formato ("S/ ", '"pts"', [$S/-280A]) que van antes o después del número. */
function literales(parte: string): string {
  return parte
    .replace(/\[\$([^\]-]*)[^\]]*\]/g, '$1') // [$S/-280A] → S/
    .replace(/\[[^\]]*\]/g, '') // [Red], [>=100]...
    .replace(/"([^"]*)"/g, '$1')
    .replace(/\\(.)/g, '$1')
    .replace(/[_*]./g, '') // espaciados de alineación
}

/**
 * Número con el formato de Excel, en lo básico: decimales, separador de miles,
 * porcentaje y texto fijo alrededor (moneda, unidades). Lo demás cae en el
 * número tal cual.
 */
export function formatearNumero(valor: number, numFmt?: string): string {
  const secciones = (numFmt ?? '').split(';')
  let fmt = secciones[0] ?? ''
  // segunda sección = formato de negativos (sin el signo, que lo pone la sección)
  if (valor < 0 && secciones[1]) {
    fmt = secciones[1]
    valor = Math.abs(valor)
  }
  if (!fmt || /^general$/i.test(fmt) || fmt === '@') {
    return new Intl.NumberFormat('es-PE', { maximumFractionDigits: 10, useGrouping: false }).format(valor)
  }
  // Los dígitos se buscan con los literales tapados: si no, el "280" de
  // [$S/-280A] o un "0" entre comillas se confundirían con el número.
  const tapado = fmt.replace(/\[[^\]]*\]|"[^"]*"|\\./g, (m) => ' '.repeat(m.length))
  const patron = /[#0?,]*[0#?](\.[0#?]+)?/.exec(tapado)
  if (!patron) return String(valor)
  const decimales = patron[1] ? patron[1].length - 1 : 0
  const porcentaje = fmt.includes('%')
  const miles = patron[0].includes(',')
  const n = porcentaje ? valor * 100 : valor
  const texto = new Intl.NumberFormat('es-PE', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
    useGrouping: miles,
  }).format(n)
  const antes = literales(fmt.slice(0, patron.index))
  const despues = literales(fmt.slice(patron.index + patron[0].length))
  return `${antes}${texto}${despues}`
}

function esFormatoFecha(numFmt?: string): boolean {
  if (!numFmt) return false
  const sinLiterales = numFmt.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '')
  return /[dmy]/i.test(sinLiterales) && !/[0#]/.test(sinLiterales)
}

/** El valor que se ve en la celda: resultado de la fórmula, texto enriquecido, enlace... */
export function textoDeValor(valor: CellValue, numFmt?: string): string {
  if (valor === null || valor === undefined) return ''
  if (valor instanceof Date) return fechaUtc(valor, /h/i.test(numFmt ?? ''))
  if (typeof valor === 'number') {
    // un número con formato de fecha que ExcelJS no convirtió (fecha serial)
    if (esFormatoFecha(numFmt)) {
      const fecha = new Date(Math.round((valor - 25569) * 86400000))
      return fechaUtc(fecha, /h/i.test(numFmt ?? ''))
    }
    return formatearNumero(valor, numFmt)
  }
  if (typeof valor === 'boolean') return valor ? 'VERDADERO' : 'FALSO'
  if (typeof valor === 'string') return valor
  if (typeof valor === 'object') {
    if ('richText' in valor) return valor.richText.map((t) => t.text).join('')
    if ('formula' in valor || 'sharedFormula' in valor) {
      const resultado = (valor as { result?: CellValue }).result
      if (resultado && typeof resultado === 'object' && 'error' in resultado) return String(resultado.error)
      return textoDeValor(resultado as CellValue, numFmt)
    }
    if ('hyperlink' in valor) return String(valor.text ?? valor.hyperlink)
    if ('error' in valor) return String(valor.error)
  }
  return String(valor)
}

const BORDES: Record<string, string> = {
  hair: '1px dotted',
  dotted: '1px dotted',
  dashDot: '1px dashed',
  dashDotDot: '1px dashed',
  dashed: '1px dashed',
  thin: '1px solid',
  mediumDashDot: '2px dashed',
  mediumDashDotDot: '2px dashed',
  mediumDashed: '2px dashed',
  medium: '2px solid',
  slantDashDot: '2px dashed',
  thick: '3px solid',
  double: '3px double',
}

/** Estilo CSS de una celda: fuente, relleno, alineación y bordes. */
export function estiloDeCelda(celda: Cell, esNumero: boolean): Record<string, string> {
  const e: Record<string, string> = {}
  const { font, fill, alignment, border } = celda
  if (font?.bold) e['font-weight'] = '700'
  if (font?.italic) e['font-style'] = 'italic'
  if (font?.underline || font?.strike) {
    e['text-decoration'] = [font.underline && 'underline', font.strike && 'line-through'].filter(Boolean).join(' ')
  }
  if (font?.size) e['font-size'] = `${font.size}pt`
  const colorTexto = colorCss(font?.color?.argb)
  if (colorTexto) e.color = colorTexto
  if (fill?.type === 'pattern' && fill.pattern === 'solid') {
    const fondo = colorCss(fill.fgColor?.argb)
    if (fondo) e['background-color'] = fondo
  }
  const horizontal = alignment?.horizontal
  if (horizontal === 'center' || horizontal === 'centerContinuous') e['text-align'] = 'center'
  else if (horizontal === 'right') e['text-align'] = 'right'
  else if (horizontal === 'left') e['text-align'] = 'left'
  else if (horizontal === 'justify' || horizontal === 'distributed') e['text-align'] = 'justify'
  else if (esNumero) e['text-align'] = 'right'
  const vertical = alignment?.vertical
  e['vertical-align'] = vertical === 'top' ? 'top' : vertical === 'middle' ? 'middle' : 'bottom'
  e['white-space'] = alignment?.wrapText ? 'pre-wrap' : 'pre'
  for (const lado of ['top', 'right', 'bottom', 'left'] as const) {
    const b = border?.[lado]
    if (!b?.style) continue
    e[`border-${lado}`] = `${BORDES[b.style] ?? '1px solid'} ${colorCss(b.color?.argb) ?? '#000'}`
  }
  return e
}

function valorEsNumero(valor: CellValue): boolean {
  if (typeof valor === 'number') return true
  if (valor && typeof valor === 'object' && 'result' in valor) return typeof valor.result === 'number'
  return false
}

/** Hojas que se muestran: las visibles, en el orden del libro. */
export function hojasVisibles(hojas: Worksheet[]): Worksheet[] {
  return hojas.filter((h) => h.state === 'visible' || h.state === undefined)
}

export function convertirHoja(hoja: Worksheet): HojaVista {
  const totalFilas = hoja.rowCount
  const totalColumnas = hoja.columnCount
  const ultimaFila = Math.min(totalFilas, MAX_FILAS)
  const ultimaCol = Math.min(totalColumnas, MAX_COLUMNAS)

  const colsVisibles: number[] = []
  for (let c = 1; c <= ultimaCol; c++) if (!hoja.getColumn(c).hidden) colsVisibles.push(c)
  const filasVisibles: number[] = []
  for (let f = 1; f <= ultimaFila; f++) if (!hoja.getRow(f).hidden) filasVisibles.push(f)

  // Combinadas: la primera celda visible del rango lleva el span (contando
  // solo filas/columnas visibles) y el valor de la celda maestra; el resto del
  // rango se tapa. Si la maestra está en una fila/columna oculta, el contenido
  // pasa a la primera visible para que la tabla no se descuadre.
  const spans = new Map<string, { colspan: number; rowspan: number; maestra: { fila: number; col: number } }>()
  const tapadas = new Set<string>()
  for (const rango of (hoja.model as { merges?: string[] }).merges ?? []) {
    const [ini, fin] = rango.split(':')
    if (!ini || !fin) continue
    const a = coordenadas(ini)
    const b = coordenadas(fin)
    const cols = colsVisibles.filter((c) => c >= a.col && c <= b.col)
    const filasRango = filasVisibles.filter((f) => f >= a.fila && f <= b.fila)
    for (let f = a.fila; f <= b.fila; f++) for (let c = a.col; c <= b.col; c++) tapadas.add(`${f}:${c}`)
    if (!cols.length || !filasRango.length) continue
    const ancla = `${filasRango[0]}:${cols[0]}`
    tapadas.delete(ancla)
    spans.set(ancla, { colspan: cols.length, rowspan: filasRango.length, maestra: a })
  }

  const filas: (CeldaVista | null)[][] = []
  const altos: (number | null)[] = []
  for (const f of filasVisibles) {
    const fila = hoja.getRow(f)
    altos.push(fila.height ? Math.round((fila.height * 4) / 3) : null)
    filas.push(
      colsVisibles.map((c) => {
        const clave = `${f}:${c}`
        if (tapadas.has(clave)) return null
        const span = spans.get(clave)
        const celda = span ? hoja.getCell(span.maestra.fila, span.maestra.col) : fila.getCell(c)
        return {
          texto: textoDeValor(celda.value, celda.numFmt),
          colspan: span?.colspan ?? 1,
          rowspan: span?.rowspan ?? 1,
          estilo: estiloDeCelda(celda, valorEsNumero(celda.value)),
        }
      }),
    )
  }

  return {
    nombre: hoja.name,
    columnas: colsVisibles,
    numerosFila: filasVisibles,
    anchos: colsVisibles.map((c) => anchoEnPx(hoja.getColumn(c).width)),
    filas,
    altos,
    recortada: totalFilas > MAX_FILAS || totalColumnas > MAX_COLUMNAS,
  }
}
