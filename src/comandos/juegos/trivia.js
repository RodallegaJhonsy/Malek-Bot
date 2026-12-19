import { exigirLibre, leerContenido, mezclar, nivelPedido, rondaRapida, SEGUNDOS, sinRepetir } from '../../nucleo/juegos.js'
import { normalizar } from '../../utilidades/textos.js'

const LETRAS = ['A', 'B', 'C', 'D']
const letraDe = t => /^\s*([a-d])\s*[).]?\s*$/i.exec(t)?.[1].toUpperCase()

export default {
  nombre: 'trivia',
  alias: ['pregunta', 'quiz'],
  emoji: '🧠',
  descripcion: 'Pregunta de cultura general con 4 opciones',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const preguntas = await leerContenido('trivia')
    const nivel = nivelPedido(texto)
    const p = await sinRepetir(chat, `trivia-${nivel}`, preguntas.filter(x => x.nivel === nivel), x => x.pregunta)
    const opciones = mezclar([p.correcta, ...p.incorrectas])
    const buena = LETRAS[opciones.indexOf(p.correcta)]

    const segundos = SEGUNDOS[nivel]
    await rondaRapida(ctx, {
      segundos,
      unIntento: true, // si no, bastaría con probar las cuatro letras
      sueltas: t => !!letraDe(t),
      respuesta: `${buena}. ${p.correcta}`,
      acierta: t => letraDe(t) === buena || normalizar(t) === normalizar(p.correcta),
      preguntar: async () => [
        await responder(frase('juegos.trivia', {
          tema: p.tema,
          pregunta: p.pregunta,
          a: opciones[0], b: opciones[1], c: opciones[2], d: opciones[3],
          segundos,
          nivel: frase(`juegos.niveles.${nivel}`)
        }), `pregunta, es la ${buena}`)
      ]
    })
  }
}
