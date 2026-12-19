import { agenda, responderHecho } from '../../nucleo/agenda.js'
import { identidades } from '../../utilidades/lectura.js'
import { contextoDe } from '../../utilidades/personas.js'

export default {
  nombre: 'hecho',
  alias: ['yalohice', 'terminado'],
  emoji: '☑️',
  descripcion: 'Marca una tarea como hecha y deja de recordártela',
  uso: '[número]',

  async ejecutar({ msg, chat, autor, datos, responder, reaccionar, fallar, frase }) {
    const ids = identidades(msg.key).length ? identidades(msg.key) : [autor]
    const delChat = agenda.todos().filter(r => r.chat === chat)
    const mios = delChat.filter(r => r.personas.includes(autor))
    const citado = contextoDe(msg).stanzaId
    // Con el número, respondiendo al aviso o sin nada si solo tienes uno
    const r = datos[0] ? delChat.find(r => r.id === Number(datos[0].replace('#', '')))
      : delChat.find(r => citado && r.mensajes.includes(citado)) ?? (mios.length === 1 ? mios[0] : undefined)
    if (!r) fallar(frase(datos[0] || !mios.length ? 'recordatorio.noExiste' : 'recordatorio.hecho.cual'))
    if (!(await responderHecho({ ids, frase, responder, reaccionar: async () => {} }, r))) fallar(frase('recordatorio.ajeno'))
  }
}
