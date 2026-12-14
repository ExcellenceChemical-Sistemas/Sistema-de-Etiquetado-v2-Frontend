import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import {
  anchoEnPx,
  colorCss,
  convertirHoja,
  formatearNumero,
  hojasVisibles,
  MAX_FILAS,
  textoDeValor,
} from './hojaExcel'

/** Escribe y vuelve a leer el libro, como lo recibe el visor desde Storage. */
async function idaYVuelta(libro: ExcelJS.Workbook): Promise<ExcelJS.Workbook> {
  const buffer = await libro.xlsx.writeBuffer()
  const leido = new ExcelJS.Workbook()
  await leido.xlsx.load(buffer as ArrayBuffer)
  return leido
}

describe('formatearNumero', () => {
  it('General muestra el número sin separador de miles', () => {
    expect(formatearNumero(1234.5, 'General')).toBe('1234.5')
    expect(formatearNumero(7)).toBe('7')
  })

  it('respeta decimales y separador de miles', () => {
    expect(formatearNumero(1234.567, '#,##0.00')).toBe('1,234.57')
    expect(formatearNumero(3, '0.0')).toBe('3.0')
  })

  it('porcentaje', () => {
    expect(formatearNumero(0.953, '0%')).toBe('95%')
    expect(formatearNumero(0.953, '0.0%')).toBe('95.3%')
  })

  it('texto fijo alrededor: moneda y unidades', () => {
    expect(formatearNumero(1500, '"S/ "#,##0.00')).toBe('S/ 1,500.00')
    expect(formatearNumero(1500, '[$S/-280A] #,##0')).toBe('S/ 1,500')
    expect(formatearNumero(12, '0" días"')).toBe('12 días')
  })

  it('usa la sección de negativos si existe', () => {
    expect(formatearNumero(-5, '0;(0)')).toBe('(5)')
  })
})

describe('textoDeValor', () => {
  it('fórmula: muestra el resultado guardado', () => {
    expect(textoDeValor({ formula: 'A1/B1', result: 0.5 } as ExcelJS.CellValue, '0%')).toBe('50%')
  })

  it('fecha en UTC, con hora solo si el formato la tiene', () => {
    const fecha = new Date(Date.UTC(2026, 2, 5, 14, 30))
    expect(textoDeValor(fecha, 'dd/mm/yyyy')).toBe('05/03/2026')
    expect(textoDeValor(fecha, 'dd/mm/yyyy hh:mm')).toBe('05/03/2026 14:30')
  })

  it('texto enriquecido, booleanos y error', () => {
    expect(textoDeValor({ richText: [{ text: 'Meta ' }, { text: 'anual' }] })).toBe('Meta anual')
    expect(textoDeValor(true)).toBe('VERDADERO')
    expect(textoDeValor({ error: '#DIV/0!' } as ExcelJS.CellValue)).toBe('#DIV/0!')
    expect(textoDeValor(null)).toBe('')
  })
})

describe('colorCss y anchoEnPx', () => {
  it('convierte ARGB y descarta colores de tema', () => {
    expect(colorCss('FFC00000')).toBe('#C00000')
    expect(colorCss(undefined)).toBeUndefined()
    expect(colorCss('nope')).toBeUndefined()
  })

  it('ancho por defecto de Excel ≈ 64px', () => {
    expect(anchoEnPx()).toBe(64)
    expect(anchoEnPx(20)).toBe(145)
  })
})

describe('convertirHoja', () => {
  it('valores, estilo, combinadas y filas/columnas ocultas', async () => {
    const libro = new ExcelJS.Workbook()
    const hoja = libro.addWorksheet('Comercial')
    hoja.getCell('A1').value = 'Indicador comercial'
    hoja.mergeCells('A1:C1')
    hoja.getCell('A1').font = { bold: true, color: { argb: 'FFFFFFFF' } }
    hoja.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } }
    hoja.getCell('A1').alignment = { horizontal: 'center' }
    hoja.getRow(2).values = ['Mes', 'Meta', 'Real']
    hoja.getRow(3).values = ['Ene', 0.9, 0.82]
    hoja.getCell('B3').numFmt = '0%'
    hoja.getCell('C3').numFmt = '0%'
    hoja.getCell('D3').value = 'auxiliar'
    hoja.getColumn('D').hidden = true
    hoja.getRow(4).values = ['oculta']
    hoja.getRow(4).hidden = true
    hoja.getColumn('A').width = 20

    const vista = convertirHoja((await idaYVuelta(libro)).getWorksheet('Comercial')!)

    expect(vista.nombre).toBe('Comercial')
    expect(vista.anchos).toEqual([145, 64, 64]) // la D no está
    expect(vista.columnas).toEqual([1, 2, 3])
    expect(vista.numerosFila).toEqual([1, 2, 3])
    expect(vista.filas).toHaveLength(3) // la fila 4 no está
    expect(vista.recortada).toBe(false)

    const titulo = vista.filas[0]![0]!
    expect(titulo.texto).toBe('Indicador comercial')
    expect(titulo.colspan).toBe(3)
    expect(titulo.estilo).toMatchObject({
      'font-weight': '700',
      color: '#FFFFFF',
      'background-color': '#1F4E78',
      'text-align': 'center',
    })
    expect(vista.filas[0]!.slice(1)).toEqual([null, null])

    expect(vista.filas[2]!.map((c) => c?.texto)).toEqual(['Ene', '90%', '82%'])
    expect(vista.filas[2]![1]!.estilo['text-align']).toBe('right') // número sin alineación propia
  })

  it('una combinada cuya primera columna está oculta muestra el valor en la primera visible', async () => {
    const libro = new ExcelJS.Workbook()
    const hoja = libro.addWorksheet('H')
    hoja.getCell('A1').value = 'Título'
    hoja.mergeCells('A1:C1')
    hoja.getColumn('A').hidden = true
    hoja.getCell('B2').value = 'x'

    const vista = convertirHoja((await idaYVuelta(libro)).getWorksheet('H')!)

    expect(vista.columnas).toEqual([2, 3])
    expect(vista.filas[0]).toEqual([expect.objectContaining({ texto: 'Título', colspan: 2 }), null])
    expect(vista.filas[1]!.map((c) => c?.texto)).toEqual(['x', ''])
  })

  it('recorta hojas enormes y lo avisa', async () => {
    const libro = new ExcelJS.Workbook()
    const hoja = libro.addWorksheet('Grande')
    hoja.getCell(MAX_FILAS + 5, 1).value = 'fin'
    const vista = convertirHoja(hoja)
    expect(vista.filas).toHaveLength(MAX_FILAS)
    expect(vista.recortada).toBe(true)
  })

  it('hojasVisibles deja afuera las ocultas', () => {
    const libro = new ExcelJS.Workbook()
    libro.addWorksheet('Visible')
    libro.addWorksheet('Oculta', { state: 'hidden' })
    libro.addWorksheet('MuyOculta', { state: 'veryHidden' })
    expect(hojasVisibles(libro.worksheets).map((h) => h.name)).toEqual(['Visible'])
  })
})
