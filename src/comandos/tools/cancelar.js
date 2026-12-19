import { jidNormalizedUser } from 'baileys'
import { agenda } from '../../nucleo/agenda.js'

export default {
  nombre: 'cancelar',
  alias: ['olvidar'],
  emoji: '🔕',
  descripcion: 'Cancela un recordatorio',
  uso: '<número>',
  minimoDatos: 1,

  async ejecutar({ msg, chat, datos, rango, responder, fallar, frase }) {
    const id = Number(datos[0].replace('#', ''))
    const autor = jidNormalizedUser(msg.key.participant || chat)
    const r = agenda.todos().find(r => r.id === id && r.chat === chat)
    if (!r) fallar(frase('recordatorio.noExiste'))
    // Cada quien cancela los suyos; los admins y el dueño, cualquiera del grupo
    if (r.autor !== autor && rango === 'todos') fallar(frase('recordatorio.ajeno'))
    await agenda.quitar(id)
    await responder(frase('recordatorio.cancelado', { asunto: r.asunto }))
  }
}
