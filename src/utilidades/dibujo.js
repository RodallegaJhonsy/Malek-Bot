import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { rutas } from './rutas.js'

export const FUENTE = 'Lilita One'
export const escaparSvg = t => String(t).replace(/[&<>"]/g, l => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[l])

// El dibujante y la fuente se cargan una sola vez, la primera vez que se usan
let listo
const preparar = () => (listo ??= (async () => {
  const { initWasm, Resvg } = await import('@resvg/resvg-wasm')
  await initWasm(await readFile(fileURLToPath(import.meta.resolve('@resvg/resvg-wasm/index_bg.wasm'))))
  return { Resvg, font: { fontBuffers: [await readFile(rutas.fuente)], defaultFontFamily: FUENTE } }
})())

// Caja que ocupa un dibujo: { x, y, width, height }
export async function medirSvg(svg) {
  const { Resvg, font } = await preparar()
  const dibujo = new Resvg(svg, { font })
  const caja = dibujo.getBBox()
  dibujo.free()
  return caja
}

// SVG -> PNG. "fitTo" es opcional: { mode: 'width', value: 512 }
export async function dibujarSvg(svg, fitTo) {
  const { Resvg, font } = await preparar()
  const dibujo = new Resvg(svg, { font, ...(fitTo ? { fitTo } : {}) })
  const imagen = dibujo.render()
  const png = Buffer.from(imagen.asPng())
  imagen.free()
  dibujo.free()
  return png
}
