import { contextoDe, mismaPersona } from '../../utilidades/personas.js'

export default {
  nombre: 'delete',
  alias: ['del', 'borrar'],
  emoji: '🗑️',
  descripcion: 'Borra el mensaje al que respondes',
  permiso: 'admin',

  async ejecutar({ sock, chat, msg, idsDelBot, esBotAdmin, fallar, frase }) {
    const { stanzaId, participant } = contextoDe(msg)
    if (!stanzaId || !participant) fallar(frase('grupo.queBorro'))
    const esMio = mismaPersona({ id: participant }, idsDelBot)
    if (!esMio && !esBotAdmin) fallar(frase('grupo.necesitoAdmin'))
    // Sin respuesta: basta con la reacción ✅
    await sock.sendMessage(chat, { delete: { remoteJid: chat, id: stanzaId, participant, fromMe: esMio } })
  }
}
