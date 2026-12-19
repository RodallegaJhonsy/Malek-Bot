import { exigirLibre, leerContenido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { aciertaFrase } from '../../utilidades/textos.js'

const SEGUNDOS = 45
const PISTA = 20

// "El rey león" -> "E▢ R▢▢ L▢▢▢"
const iniciales = t => t.toUpperCase().split(' ').map(p => p[0] + p.slice(1).replace(/[\p{L}\p{N}]/gu, '▢')).join('  ')

export default {
  nombre: 'jeroglifico',
  alias: ['emojis', 'descifra'],
  emoji: '🧩',
  descripcion: 'Descifra la frase escrita con emojis',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirLibre(chat)
    const j = await sinRepetir(chat, 'jeroglifico', await leerContenido('jeroglificos'), x => x.emojis)
    await rondaRapida(ctx, {
      segundos: SEGUNDOS,
      respuesta: j.respuesta,
      acierta: t => aciertaFrase(t, [j.respuesta, ...j.otros]),
      preguntar: async () => [
        await responder(frase('juegos.jeroglifico', { tema: j.tema, emojis: j.emojis, segundos: SEGUNDOS }), `jeroglífico: ${j.respuesta}`)
      ],
      etapas: [{ segundos: PISTA, enviar: () => sock.sendMessage(chat, { text: frase('juegos.jeroglificoPista', { emojis: j.emojis, pista: iniciales(j.respuesta), segundos: SEGUNDOS - PISTA }) }) }]
    })
  }
}
