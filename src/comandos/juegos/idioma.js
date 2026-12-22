import { exigirLibre, leerContenido, nivelPedido, rondaRapida, SEGUNDOS, sinRepetir } from '../../nucleo/juegos.js'
import { acierta } from '../../utilidades/textos.js'

export default {
  nombre: 'idioma',
  alias: ['idiomas', 'lenguaje'],
  emoji: '🗺️',
  descripcion: 'Adivina en qué idioma está el texto',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const idiomas = await leerContenido('idiomas')
    const nivel = nivelPedido(texto, 35)
    const idioma = await sinRepetir(chat, `idioma-${nivel}`, idiomas.filter(i => i.nivel === nivel), i => i.idioma)
    const ejemplo = await sinRepetir(chat, `frase-${idioma.idioma}`, idioma.frases)

    const segundos = SEGUNDOS[nivel]
    await rondaRapida(ctx, {
      nivel,
      segundos,
      respuesta: idioma.idioma,
      acierta: t => acierta(
        t,
        [idioma.idioma, ...idioma.otros, ...idioma.paises],
        idiomas.filter(i => i !== idioma).flatMap(i => [i.idioma, ...i.otros])
      ),
      preguntar: async () => [
        await responder(frase('juegos.idioma', { texto: ejemplo, segundos, nivel: frase(`juegos.niveles.${nivel}`) }), `texto en ${idioma.idioma}`)
      ]
    })
  }
}
