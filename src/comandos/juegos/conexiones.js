import { exigirLibre, leerContenido, mezclar, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { COLOR, ficha, pantalla } from '../../utilidades/dibujo.js'
import { menciona } from '../../utilidades/textos.js'

const SEGUNDOS = 45
const PISTA = 20

export default {
  nombre: 'conexiones',
  alias: ['conexion', 'relacion'],
  emoji: '🔗',
  descripcion: 'Descubre qué tienen en común las palabras',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirLibre(chat)
    const grupo = await sinRepetir(chat, 'conexiones', await leerContenido('conexiones'), c => c.respuesta)
    const [extra, ...palabras] = mezclar(grupo.palabras).slice(0, 5)

    const dibujar = color => pantalla('Conexiones', 530, palabras.map((p, i) => ficha({
      x: 30 + (i % 2) * 340, y: 110 + (i >> 1) * 196, ancho: 320, alto: 176, texto: p, color
    })).join(''))

    await rondaRapida(ctx, {
      segundos: SEGUNDOS,
      respuesta: grupo.respuesta,
      acierta: t => menciona(t, grupo.claves),
      preguntar: async () => [
        await responder({
          image: await dibujar(COLOR.ficha),
          mimetype: 'image/png',
          caption: frase('juegos.conexiones', { segundos: SEGUNDOS })
        }, `conexiones: ${grupo.respuesta}`)
      ],
      etapas: [{ segundos: PISTA, enviar: () => sock.sendMessage(chat, { text: frase('juegos.conexionesPista', { palabra: extra, segundos: SEGUNDOS - PISTA }) }) }],
      imagenFinal: () => dibujar(COLOR.bien)
    })
  }
}
