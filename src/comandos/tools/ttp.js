import { aSticker } from '../../utilidades/conversiones.js'
import { dibujarSvg, escaparSvg, FUENTE, medirSvg } from '../../utilidades/dibujo.js'
import { enviarSticker } from '../../utilidades/firma.js'
import { textoCitado } from '../../utilidades/lectura.js'

const MAXIMO = 120

// Reparte las palabras en las líneas que dejan la letra más grande
function repartir(texto) {
  const palabras = texto.split(' ').flatMap(p => p.match(/.{1,14}/gu))
  let mejor
  for (let ancho = Math.max(...palabras.map(p => p.length)); ancho <= texto.length; ancho++) {
    const lineas = ['']
    for (const p of palabras) {
      const junta = `${lineas.at(-1)} ${p}`.trim()
      if (junta.length <= ancho) lineas[lineas.length - 1] = junta
      else lineas.push(p)
    }
    const letra = Math.min(1 / (Math.max(...lineas.map(l => l.length)) * 0.5), 1 / lineas.length)
    if (!mejor || letra > mejor.letra) mejor = { lineas, letra }
  }
  return mejor?.lineas ?? palabras
}

async function dibujar(lineas) {
  const letras = lineas
    .map((l, i) => `<text x="0" y="${i * 100}" text-anchor="middle" font-family="${FUENTE}" font-size="100" fill="white" stroke="black" stroke-width="14" stroke-linejoin="round" paint-order="stroke">${escaparSvg(l)}</text>`)
    .join('')
  const svg = caja => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caja}">${letras}</svg>`

  // Primero se mide el texto y luego se dibuja justo a ese tamaño
  const c = await medirSvg(svg('0 0 100 100'))
  if (!c?.width) return
  const borde = 10
  const caja = [c.x - borde, c.y - borde, c.width + borde * 2, c.height + borde * 2]
  return dibujarSvg(svg(caja.join(' ')), { mode: caja[2] >= caja[3] ? 'width' : 'height', value: 512 })
}

export default {
  nombre: 'ttp',
  alias: ['texto'],
  emoji: '🔤',
  descripcion: 'Convierte un texto en sticker',
  uso: '<texto>',

  async ejecutar({ msg, texto, responder, fallar, frase }) {
    const pedido = texto || textoCitado(msg)
    if (!pedido) fallar(frase('ttp.sinTexto'))
    // La letra solo trae el alfabeto latino
    const limpio = pedido.normalize('NFC').replace(/[^\p{Script=Latin}0-9\p{P}$+<=>|\s]/gu, '').replace(/\s+/g, ' ').trim()
    if (!limpio) fallar(frase('ttp.sinLetras'))
    if (limpio.length > MAXIMO) fallar(frase('ttp.muyLargo', { maximo: MAXIMO }))

    const png = await dibujar(repartir(limpio))
    if (!png) fallar(frase('ttp.sinLetras'))
    const { webp } = await aSticker(png)
    await enviarSticker({ responder, frase }, webp, 'de texto')
  }
}
