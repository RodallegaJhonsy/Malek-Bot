import { aSticker } from '../../utilidades/conversiones.js'
import { buscarMedio, descargar } from '../../utilidades/multimedia.js'
import { enviarSticker } from '../../utilidades/firma.js'

export default {
  nombre: 'sticker',
  alias: ['s', 'stiker'],
  emoji: '🖼️',
  descripcion: 'Convierte una foto o un video corto en sticker',
  uso: '[recortar]',
  segundosMaximos: 180, // los videos tardan en un teléfono

  async ejecutar({ sock, msg, datos, responder, fallar, frase }) {
    const medio = buscarMedio(msg)
    if (medio?.tipo === 'sticker') fallar(frase('sticker.yaEsSticker'))
    if (!medio || medio.tipo === 'audio') fallar(frase('sticker.sinFoto'))

    const encuadre = /^(recortar|crop|r)$/i.test(datos[0] ?? '') ? 'recortado' : 'completo'
    const { webp, animado } = await aSticker(await descargar(sock, medio), encuadre)
    await enviarSticker({ responder, frase }, webp, animado ? 'animado' : 'quieto')
  }
}
