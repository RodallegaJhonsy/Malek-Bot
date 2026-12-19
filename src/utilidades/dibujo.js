import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'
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

// SVG cuadrado -> sus píxeles: { lado, datos } con 4 números (rojo, verde, azul, opacidad) por píxel
export async function pixelesDe(svg, lado) {
  const { Resvg, font } = await preparar()
  const dibujo = new Resvg(svg, { font, fitTo: { mode: 'width', value: lado } })
  const imagen = dibujo.render()
  const datos = Uint8Array.from(imagen.pixels)
  imagen.free()
  dibujo.free()
  return { lado, datos }
}

// Dibujos de !pixel y !zoom: fotos JPG cuadradas, listas para poner en una pantalla
export const leerDibujos = async elegidos =>
  unzipSync(await readFile(rutas.dibujos), elegidos && { filter: f => elegidos.includes(f.name) })
export async function leerDibujo(nombre) {
  const jpg = (await leerDibujos([`${nombre}.jpg`]))[`${nombre}.jpg`]
  if (!jpg) throw new Error(`no existe el dibujo "${nombre}"`)
  return `<image width="100" height="100" href="data:image/jpeg;base64,${Buffer.from(jpg).toString('base64')}"/>`
}

// ── Estilo de las pantallas de los juegos ──
export const COLOR = { fondo: '#15171f', ficha: '#242733', borde: '#3a3f50', apagado: '#4a4e5c', bien: '#2fa35b', mal: '#c8433f', casi: '#e0a526' }
export const COLOR_LETRA = { A: '#e5484d', B: '#3e7bfa', C: '#2fa35b', D: '#e08a1e' }

export const escrito = (t, x, y, tam, extra = '') =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FUENTE}" font-size="${tam}" fill="white" ${extra}>${escaparSvg(t)}</text>`

// Pantalla completa: fondo oscuro con el título arriba. Ancho fijo de 720
export const pantalla = (titulo, alto, cuerpo) =>
  dibujarSvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="${alto}" viewBox="0 0 720 ${alto}"><rect width="720" height="${alto}" fill="${COLOR.fondo}"/>${escrito(titulo.toUpperCase(), 360, 74, Math.min(52, 660 / (titulo.length * 0.58)))}${cuerpo}</svg>`)

// Ficha con un texto que se acomoda solo, en una o dos líneas
export function ficha({ x, y, ancho, alto, texto, letra, color = COLOR.ficha }) {
  const palabras = texto.split(' ')
  const cortes = palabras.map((_, i) => [palabras.slice(0, i).join(' '), palabras.slice(i).join(' ')].filter(Boolean))
  const tamPara = lineas => Math.min(50, (alto - 22) / lineas.length / 1.1, ...lineas.map(l => (ancho - 44) / (l.length * 0.56)))
  const lineas = cortes.reduce((a, b) => (tamPara(b) > tamPara(a) + 4 ? b : a))
  const tam = tamPara(lineas)
  const centro = y + alto / 2 + (letra ? 16 : 0)
  return `<rect x="${x}" y="${y}" width="${ancho}" height="${alto}" rx="22" fill="${color}" stroke="${COLOR.borde}" stroke-width="4"/>` +
    (letra ? `<circle cx="${x + 38}" cy="${y + 38}" r="24" fill="${COLOR_LETRA[letra]}"/>${escrito(letra, x + 38, y + 48, 30)}` : '') +
    lineas.map((l, i) => escrito(l, x + ancho / 2, centro + tam * 0.36 + (i - (lineas.length - 1) / 2) * tam * 1.1, tam)).join('')
}

// ── Para los juegos de adivinar un dibujo (!pixel y !zoom) ──
// Muestra un pedazo del dibujo, que mide 100×100: todo, o solo "ancho" desde x, y.
// Primero corta en el tamaño original y después agranda: al revés tarda veinte veces más.
export async function recorte(dibujo, x = 0, y = 0, ancho = 100) {
  const lado = Math.min(640, Math.round(ancho * 9.12))
  const png = await dibujarSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="${x} ${y} ${ancho} ${ancho}">${dibujo}</svg>`)
  return `<image x="40" y="110" width="640" height="640" href="data:image/png;base64,${png.toString('base64')}"/>`
}
// Puntos de abajo: cuántas pistas van
export const puntos = (van, total) => Array.from({ length: total }, (_, i) =>
  `<circle cx="${360 + (i - (total - 1) / 2) * 44}" cy="794" r="11" fill="${i < van ? COLOR.casi : COLOR.borde}"/>`).join('')
export const revelar = async (nombre, dibujo) => pantalla(nombre, 800, await recorte(dibujo))
const LADO = 640
// Reduce la imagen a pocos cuadros: cada uno es el color promedio de su zona
export function cuadros({ lado, datos }, cantos) {
  const paso = lado / cantos
  const t = LADO / cantos
  const partes = []
  for (let f = 0; f < cantos; f++) {
    for (let c = 0; c < cantos; c++) {
      const suma = [0, 0, 0]
      let n = 0
      for (let y = Math.floor(f * paso); y < Math.floor((f + 1) * paso); y++) {
        for (let x = Math.floor(c * paso); x < Math.floor((c + 1) * paso); x++) {
          for (let k = 0; k < 3; k++) suma[k] += datos[(y * lado + x) * 4 + k]
          n++
        }
      }
      partes.push(`<rect x="${(40 + c * t).toFixed(2)}" y="${(110 + f * t).toFixed(2)}" width="${(t + 0.6).toFixed(2)}" height="${(t + 0.6).toFixed(2)}" fill="rgb(${suma.map(s => Math.round(s / n)).join()})"/>`)
    }
  }
  return `<g shape-rendering="crispEdges">${partes.join('')}</g>`
}
