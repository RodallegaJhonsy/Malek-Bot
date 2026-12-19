import { agenda, faltan } from '../../nucleo/agenda.js'
import { escribirCada, escribirFecha } from '../../utilidades/fechas.js'

export default {
  nombre: 'recordatorios',
  alias: ['misrecordatorios'],
  emoji: '🗓️',
  descripcion: 'Muestra tus recordatorios de este chat',

  async ejecutar({ chat, autor, responder, frase }) {
    const mios = agenda.todos().filter(r => r.chat === chat && (r.autor === autor || faltan(r).includes(autor))).sort((a, b) => a.proximo - b.proximo)
    if (!mios.length) return responder(frase('recordatorio.ninguno'))
    const lista = mios.map(r => frase('recordatorio.enLista', {
      id: r.id, asunto: r.asunto, proximo: escribirFecha(r.proximo), cada: escribirCada(r)
    })).join('\n\n')
    await responder(frase('recordatorio.lista', { lista }), `${mios.length} recordatorio(s)`)
  }
}
