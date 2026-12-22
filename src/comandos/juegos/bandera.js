import { exigirLibre, leerContenido, nivelPedido, rondaRapida, SEGUNDOS, sinRepetir } from '../../nucleo/juegos.js'
import { acierta } from '../../utilidades/textos.js'

export default {
  nombre: 'bandera',
  alias: ['banderas', 'flag'],
  emoji: '🚩',
  descripcion: 'Adivina de qué país es la bandera',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { sock, chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const paises = await leerContenido('banderas')
    const nivel = nivelPedido(texto, 55)
    const pais = await sinRepetir(chat, `bandera-${nivel}`, paises.filter(p => p.nivel === nivel), p => p.id)

    // Chad y Rumania, o Mónaco e Indonesia, se ven iguales en emoji: valen las dos
    const validos = paises.filter(p => p === pais || p.id === pais.igualA)
    const nombres = lista => lista.flatMap(p => [p.pais, ...p.otros])
    const segundos = SEGUNDOS[nivel]
    await rondaRapida(ctx, {
      nivel,
      segundos,
      respuesta: `${pais.bandera} ${pais.pais}`,
      acierta: t => acierta(t, nombres(validos), nombres(paises.filter(p => !validos.includes(p)))),
      preguntar: async () => [
        await responder(frase('juegos.bandera', { segundos, nivel: frase(`juegos.niveles.${nivel}`) }), `bandera de ${pais.pais}`),
        await sock.sendMessage(chat, { text: pais.bandera }) // sola, para que WhatsApp la muestre grande
      ]
    })
  }
}
