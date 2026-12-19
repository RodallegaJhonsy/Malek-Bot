import { readFile } from 'node:fs/promises'
import { azar, sinRepetir } from '../../nucleo/juegos.js'
import { enviarSticker } from '../../utilidades/firma.js'
import { rutas } from '../../utilidades/rutas.js'

export default {
  nombre: 'moneda',
  alias: ['caraosello', 'coin'],
  emoji: '🪙',
  descripcion: 'Lanza una moneda: cara o sello',

  async ejecutar({ chat, responder, frase }) {
    const lado = azar(2) ? 'cara' : 'sello'
    const color = await sinRepetir(chat, 'color-moneda', [1, 2, 3])
    const sticker = await readFile(`${rutas.stickersDeJuego}/${lado}-${color}.webp`)
    await enviarSticker({ responder, frase }, sticker, `con ${lado},`)
  }
}
