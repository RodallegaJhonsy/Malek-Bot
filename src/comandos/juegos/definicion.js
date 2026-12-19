import { exigirLibre, leerContenido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { acierta } from '../../utilidades/textos.js'

const SEGUNDOS = 30
const PISTA = 15

export default {
  nombre: 'definicion',
  alias: ['significa', 'diccionario'],
  emoji: '📖',
  descripcion: 'Adivina la palabra a partir de su significado',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirLibre(chat)
    const todas = await leerContenido('definiciones')
    const d = await sinRepetir(chat, 'definicion', todas, x => x.palabra)
    const pista = `${d.palabra[0].toUpperCase()}${'▢'.repeat(d.palabra.length - 1)}`
    const correcta = t => acierta(t, [d.palabra, ...d.otros], todas.filter(x => x !== d).map(x => x.palabra))
    await rondaRapida(ctx, {
      segundos: SEGUNDOS,
      sueltas: correcta, // si alguien la dice en el chat, vale aunque no responda al mensaje
      respuesta: d.palabra,
      acierta: correcta,
      preguntar: async () => [
        await responder(frase('juegos.definicion', { tema: d.tema, definicion: d.definicion, letras: d.palabra.length, segundos: SEGUNDOS }), `definición de ${d.palabra}`)
      ],
      etapas: [{ segundos: PISTA, enviar: () => sock.sendMessage(chat, { text: frase('juegos.definicionPista', { pista, segundos: SEGUNDOS - PISTA }) }) }]
    })
  }
}
