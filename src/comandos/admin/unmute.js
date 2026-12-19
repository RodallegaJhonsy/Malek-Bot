import { buscarFicha, guardarReglas, idsDe, quitarFicha, reglasDe } from '../../nucleo/moderacion.js'
import { arroba, buscarPersonas } from '../../utilidades/personas.js'

export default {
  nombre: 'unmute',
  alias: ['desilenciar', 'hablar'],
  emoji: '🔊',
  descripcion: 'Le devuelve la palabra a alguien',
  uso: '@persona',
  permiso: 'admin',

  async ejecutar({ chat, msg, datos, responder, fallar, frase, datosGrupo }) {
    const personas = buscarPersonas((await datosGrupo()).participants, msg, datos)
    if (!personas.length) fallar(frase('grupo.aQuien'))
    const { silenciados } = reglasDe(chat)
    const libres = personas.filter(p => {
      const ficha = buscarFicha(silenciados, idsDe(p))
      if (ficha) quitarFicha(silenciados, ficha)
      return ficha && ficha.hasta > Date.now()
    })
    await guardarReglas()
    if (!libres.length) fallar(frase('moderacion.noSilenciado'))
    await responder({ text: frase('moderacion.conVoz', { personas: libres.map(arroba).join(' ') }), mentions: libres.map(p => p.id) })
  }
}
