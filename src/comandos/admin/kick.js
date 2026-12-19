import { personasParaModerar, sacar } from '../../nucleo/moderacion.js'
import { arroba } from '../../utilidades/personas.js'

export default {
  nombre: 'kick',
  alias: ['sacar', 'expulsar'],
  emoji: '🦶',
  descripcion: 'Saca a alguien del grupo',
  uso: '@persona',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar(ctx) {
    const { sock, chat, responder, fallar, frase } = ctx
    const personas = await personasParaModerar(ctx)
    const fuera = await sacar(sock, chat, personas)
    if (!fuera.length) fallar(frase('grupo.noSePudo'))
    await responder({
      text: frase('grupo.fuera', { personas: fuera.map(arroba).join(' ') }),
      mentions: fuera.map(p => p.id)
    }, `salieron ${fuera.length} de ${personas.length}`)
  }
}
