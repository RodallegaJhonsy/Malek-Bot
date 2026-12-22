import { abrirPartida, anotarRecord, crearMarcador, exigirLibre } from '../../nucleo/juegos.js'
import { resuelve, retoNuevo } from '../../nucleo/retos.js'
import { premiarPodio } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'

const SEGUNDOS = 75
const META = 10
const PASO = /^\s*(paso|pasar|siguiente|salta|saltar)\s*$/i

export default {
  nombre: 'tormenta',
  alias: ['contrarreloj', 'desafios'],
  emoji: '🌩️',
  descripcion: 'Resuelvan 10 desafíos antes de que acabe el tiempo',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirLibre(chat)
    const marcador = crearMarcador()
    let resueltos = 0
    let reto = await retoNuevo(chat)
    const inicio = Date.now()
    const datos = () => ({ pregunta: reto.pregunta, resueltos, meta: META, segundos: SEGUNDOS, quedan: Math.max(0, Math.ceil(SEGUNDOS - (Date.now() - inicio) / 1000)), podio: marcador.podio() })

    const partida = abrirPartida(chat, 'rapido', {
      segundos: SEGUNDOS,
      sueltas: t => resuelve(reto, t) || PASO.test(t),
      async alVencer() {
        const r = await anotarRecord(chat, 'tormenta', frase('juegos.elGrupo'), resueltos)
        const record = r.nuevo ? frase('juegos.recordNuevo') : frase('juegos.recordGrupo', { puntos: r.puntos })
        await sock.sendMessage(chat, { text: frase('juegos.tormentaPerdio', { ...datos(), record, respuesta: reto.respuestas[0] }) })
      },
      async alResponder(r) {
        const paso = PASO.test(r.texto)
        if (!paso && !resuelve(reto, r.texto)) return r.reaccionar('error')
        const anterior = reto.respuestas[0]
        if (!paso) {
          resueltos++
          marcador.sumar(r)
          if (resueltos === META) {
            partida.terminar()
            const tiempo = ((Date.now() - inicio) / 1000).toFixed(0)
            consola.resultado('exito', 'juegos/tormenta', `lo lograron en ${tiempo} s`)
            await r.reaccionar('exito')
            return r.responder(frase('juegos.tormentaGano', { ...datos(), tiempo, premio: await premiarPodio(ctx, marcador, 'tormenta') }))
          }
        }
        reto = await retoNuevo(chat)
        const clave = paso ? 'juegos.tormentaPaso' : 'juegos.tormentaSigue'
        partida.escuchar(await r.responder(frase(clave, { ...datos(), usuario: r.usuario, respuesta: anterior })))
      }
    })
    try {
      partida.renovar() // el reloj corre para todos los desafíos juntos, así que no se renueva
      partida.escuchar(await responder(frase('juegos.tormenta', datos())))
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
