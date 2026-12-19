import { readFile } from 'node:fs/promises'
import { azar, sinRepetir } from '../../nucleo/juegos.js'
import { enviarSticker } from '../../utilidades/firma.js'
import { rutas } from '../../utilidades/rutas.js'

export default {
  nombre: 'dado',
  alias: ['dice'],
  emoji: '🎲',
  descripcion: 'Lanza un dado de 1 a 6',

  async ejecutar({ chat, responder, frase }) {
    const numero = azar(6) + 1 // azar puro: puede salir el mismo dos veces, como en un dado real
    const color = await sinRepetir(chat, 'color-dado', [1, 2, 3]) // lo que no se repite es el color
    const sticker = await readFile(`${rutas.stickersDeJuego}/dado-${numero}-${color}.webp`)
    await enviarSticker({ responder, frase }, sticker, `con el ${numero},`)
  }
}
