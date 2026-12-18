import { crearQr } from '../../utilidades/codigos.js'
import { textoCitado } from '../../utilidades/lectura.js'

const MAXIMO = 1000

export default {
  nombre: 'qr',
  alias: ['crearqr'],
  emoji: '🔳',
  descripcion: 'Crea un código QR',
  uso: '<texto o enlace>',

  async ejecutar({ msg, texto, responder, fallar, frase }) {
    const contenido = texto || textoCitado(msg)
    if (!contenido) fallar(frase('qr.sinTexto'))
    if (contenido.length > MAXIMO) fallar(frase('qr.muyLargo', { maximo: MAXIMO }))
    await responder({ image: await crearQr(contenido), mimetype: 'image/png', caption: frase('qr.listo') }, 'un QR')
  }
}
