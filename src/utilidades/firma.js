import { randomUUID } from 'node:crypto'
import { firmarSticker } from './webp.js'

// Envía un sticker con el nombre de quien lo pidió y el del bot ("sticker.paquete" y "sticker.autor")
export function enviarSticker({ responder, frase }, webp, detalle) {
  const sticker = firmarSticker(webp, {
    id: randomUUID(),
    paquete: frase('sticker.paquete'),
    autor: frase('sticker.autor'),
    emojis: ['✨']
  })
  return responder({ sticker }, `sticker ${detalle} de ${Math.round(sticker.length / 1024)} KB`)
}
