import { aMp3 } from '../../utilidades/conversiones.js'
import { buscarMedio, descargar } from '../../utilidades/multimedia.js'

export default {
  nombre: 'tomp3',
  alias: ['mp3', 'audio'],
  emoji: '🎵',
  descripcion: 'Saca el audio de un video',
  segundosMaximos: 180,

  async ejecutar({ sock, msg, responder, fallar, frase }) {
    const medio = buscarMedio(msg)
    if (!['video', 'audio', 'document'].includes(medio?.tipo)) fallar(frase('tomp3.sinVideo'))

    const audio = await aMp3(await descargar(sock, medio))
    await responder({ audio, mimetype: 'audio/mpeg' }, `mp3 de ${Math.round(audio.length / 1024)} KB`)
  }
}
