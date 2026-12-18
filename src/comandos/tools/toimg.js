import { aFoto } from '../../utilidades/conversiones.js'
import { buscarMedio, descargar } from '../../utilidades/multimedia.js'

export default {
  nombre: 'toimg',
  alias: ['foto', 'img'],
  emoji: '📸',
  descripcion: 'Convierte un sticker en foto',
  segundosMaximos: 120,

  async ejecutar({ sock, msg, responder, fallar, frase }) {
    const medio = buscarMedio(msg)
    if (medio?.tipo !== 'sticker') fallar(frase('toimg.sinSticker'))

    const { foto, miniatura, animado } = await aFoto(await descargar(sock, medio))
    await responder({
      image: foto,
      jpegThumbnail: miniatura,
      caption: frase(animado ? 'toimg.listoAnimado' : 'toimg.listo')
    }, `foto de ${Math.round(foto.length / 1024)} KB`)
  }
}
