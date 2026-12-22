import { abrirPartida, crearMarcador, exigirLibre } from '../../nucleo/juegos.js'
import { resuelve, retoNuevo } from '../../nucleo/retos.js'
import { premiarPodio } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'

const RONDAS = 5
const SEGUNDOS = 10
const DESCANSO = 3
export default {
  nombre: 'rapidez',
  alias: ['reflejos', 'rapido'],
  emoji: '⚡',
  descripcion: '5 preguntas sencillas: gana el más veloz',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirLibre(chat)
    const marcador = crearMarcador()
    let ronda = 0
    let reto = null // null: entre una pregunta y otra

    const partida = abrirPartida(chat, 'rapido', {
      segundos: RONDAS * (SEGUNDOS + DESCANSO) + 60,
      sueltas: t => resuelve(reto, t),
      alVencer: () => {},
      async alResponder(r) {
        if (!reto) return
        if (!resuelve(reto, r.texto)) return r.reaccionar('error')
        reto = null
        marcador.sumar(r)
        consola.resultado('exito', 'juegos/rapidez', `${r.usuario} ganó la ronda ${ronda}`)
        await r.reaccionar('exito')
        partida.despues(DESCANSO, seguir)
      }
    })
    const enviar = async contenido => partida.escuchar(await sock.sendMessage(chat, contenido))

    async function seguir() {
      if (ronda === RONDAS) {
        partida.terminar()
        const podio = marcador.podio()
        const lider = marcador.lider()
        const clave = !podio ? 'rapidezNadie' : lider ? 'rapidezGano' : 'rapidezEmpate'
        return sock.sendMessage(chat, { text: frase(`juegos.${clave}`, { usuario: lider, podio, premio: podio ? await premiarPodio(ctx, marcador, 'rapidez', { minimo: 2 }) : '' }) })
      }
      const nuevo = await retoNuevo(chat)
      const actual = ++ronda
      await enviar({ text: frase('juegos.rapidezPregunta', { pregunta: nuevo.pregunta, ronda, rondas: RONDAS, segundos: SEGUNDOS }) })
      reto = nuevo
      partida.despues(SEGUNDOS + 1, async () => {
        if (ronda !== actual || !reto) return
        reto = null
        await enviar({ text: frase('juegos.rapidezTiempo', { respuesta: nuevo.respuestas[0] }) })
        partida.despues(DESCANSO, seguir)
      })
    }
    try {
      await responder(frase('juegos.rapidez', { rondas: RONDAS, segundos: SEGUNDOS, descanso: DESCANSO }))
      partida.renovar()
      partida.despues(DESCANSO, seguir)
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
