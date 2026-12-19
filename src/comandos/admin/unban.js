import { guardarReglas, quitarFicha, reglasDe } from '../../nucleo/moderacion.js'
import { contextoDe } from '../../utilidades/personas.js'

export default {
  nombre: 'unban',
  alias: ['desvetar', 'desbanear'],
  emoji: '🕊️',
  descripcion: 'Le permite volver a alguien vetado',
  uso: '[número de la lista | teléfono]',
  permiso: 'admin',

  async ejecutar({ chat, msg, datos, responder, fallar, frase }) {
    const { vetados } = reglasDe(chat)
    if (!vetados.length) fallar(frase('moderacion.sinVetados'))
    const { mentionedJid = [] } = contextoDe(msg)
    const cifras = (datos[0] ?? '').replace(/\D/g, '')
    if (!cifras && !mentionedJid.length) {
      const fecha = ms => new Date(ms).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
      const lista = vetados.map((v, i) => `*${i + 1}.* ${v.nombre} _(${fecha(v.fecha)}, por ${v.por})_`).join('\n')
      return responder(frase('moderacion.vetadosLista', { lista }), `${vetados.length} vetados`)
    }
    const ficha = vetados.find(v => v.ids.some(id => mentionedJid.includes(id) || (cifras.length >= 8 && id.startsWith(`${cifras}@`)))) ??
      (cifras.length < 4 ? vetados[Number(cifras) - 1] : undefined)
    if (!ficha) fallar(frase('moderacion.noVetado'))
    quitarFicha(vetados, ficha)
    await guardarReglas()
    await responder(frase('moderacion.perdonado', { nombre: ficha.nombre }))
  }
}
