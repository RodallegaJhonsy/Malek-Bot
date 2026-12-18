import { arroba, buscarPersonas, esDuenoDelBot, mismaPersona } from '../../utilidades/personas.js'

export default {
  nombre: 'kick',
  alias: ['sacar', 'expulsar'],
  emoji: '🦶',
  descripcion: 'Saca a alguien del grupo',
  uso: '@persona',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ sock, chat, msg, datos, idsDelBot, responder, fallar, frase, datosGrupo }) {
    const personas = buscarPersonas((await datosGrupo()).participants, msg, datos)
    if (!personas.length) fallar(frase('grupo.aQuien'))
    if (personas.length > 5) fallar(frase('grupo.muchos'))
    // Se revisa a todos antes de sacar al primero
    for (const p of personas) {
      if (mismaPersona(p, idsDelBot)) fallar(frase('grupo.noAlBot'))
      if (esDuenoDelBot(p)) fallar(frase('grupo.noAlDueno'))
      if (p.admin) fallar(frase('grupo.noAdmins'))
    }

    const resultado = await sock.groupParticipantsUpdate(chat, personas.map(p => p.id), 'remove')
    if (!resultado.some(r => r.status === '200')) fallar(frase('grupo.noSePudo'))
    const fuera = personas.filter(p => resultado.some(r => r.status === '200' && mismaPersona(p, [r.jid, r.phoneNumber])))
    await responder({
      text: frase('grupo.fuera', { personas: fuera.map(arroba).join(' ') }),
      mentions: fuera.map(p => p.id)
    }, `salieron ${fuera.length} de ${personas.length}`)
  }
}
