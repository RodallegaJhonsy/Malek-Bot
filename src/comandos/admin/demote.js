import { arroba, buscarPersonas, mismaPersona } from '../../utilidades/personas.js'

export default {
  nombre: 'demote',
  alias: ['degradar'],
  emoji: '⬇️',
  descripcion: 'Le quita el admin a alguien',
  uso: '@persona',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ sock, chat, msg, datos, idsDelBot, responder, fallar, frase, datosGrupo }) {
    const personas = buscarPersonas((await datosGrupo()).participants, msg, datos)
    if (!personas.length) fallar(frase('grupo.aQuien'))
    if (personas.length > 1) fallar(frase('grupo.soloUno'))
    const [persona] = personas
    if (mismaPersona(persona, idsDelBot)) fallar(frase('grupo.noAlBot'))
    if (persona.admin === 'superadmin') fallar(frase('grupo.esCreador'))
    if (!persona.admin) fallar(frase('grupo.noEsAdmin'))

    const [resultado] = await sock.groupParticipantsUpdate(chat, [persona.id], 'demote')
    if (resultado?.status !== '200') fallar(frase('grupo.noSePudo'))
    await responder({ text: frase('grupo.degradado', { persona: arroba(persona) }), mentions: [persona.id] })
  }
}
