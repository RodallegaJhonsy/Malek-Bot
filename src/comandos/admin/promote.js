import { arroba, buscarPersonas } from '../../utilidades/personas.js'

export default {
  nombre: 'promote',
  alias: ['ascender'],
  emoji: '⬆️',
  descripcion: 'Vuelve admin a alguien',
  uso: '@persona',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ sock, chat, msg, datos, responder, fallar, frase, datosGrupo }) {
    const personas = buscarPersonas((await datosGrupo()).participants, msg, datos)
    if (!personas.length) fallar(frase('grupo.aQuien'))
    if (personas.length > 1) fallar(frase('grupo.soloUno'))
    const [persona] = personas
    if (persona.admin) fallar(frase('grupo.yaEsAdmin'))

    const [resultado] = await sock.groupParticipantsUpdate(chat, [persona.id], 'promote')
    if (resultado?.status !== '200') fallar(frase('grupo.noSePudo'))
    await responder({ text: frase('grupo.ascendido', { persona: arroba(persona) }), mentions: [persona.id] })
  }
}
