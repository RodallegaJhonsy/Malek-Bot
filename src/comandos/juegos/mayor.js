import { abrirPartida, anotarRecord, elegir, exigirCupo } from '../../nucleo/juegos.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'
import { sinTildes } from '../../utilidades/textos.js'

const SEGUNDOS = 60
const TODOS = Array.from({ length: 100 }, (_, i) => i + 1)
const respuestaDe = t => {
  const r = /^(mayor|mas alto|alto|arriba|\+|⬆️?|👆)$|^(menor|mas bajo|bajo|abajo|-|⬇️?|👇)$/u.exec(sinTildes(t))
  return r && (r[1] ? 'mayor' : 'menor')
}

const carta = (n, x, ancho, alto, color, tam) =>
  `<rect x="${x - ancho / 2}" y="${300 - alto / 2}" width="${ancho}" height="${alto}" rx="30" fill="${color}" stroke="${COLOR.borde}" stroke-width="5"/>${escrito(n, x, 300 + tam * 0.36, tam)}`
const dibujar = (antes, ahora, estado) => pantalla('¿Mayor o menor?', 490, antes === undefined
  ? carta(ahora, 360, 300, 330, COLOR.ficha, 150)
  : carta(antes, 170, 200, 220, COLOR.ficha, 90) +
    `<path d="M300 300h60m-24-24l24 24l-24 24" fill="none" stroke="white" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>` +
    carta(ahora, 530, 280, 320, estado === 'mal' ? COLOR.mal : COLOR.bien, 140))

export default {
  nombre: 'mayor',
  alias: ['menor', 'mayoromenor'],
  emoji: '🎚️',
  descripcion: '¿El siguiente número será mayor o menor?',

  async ejecutar(ctx) {
    const { sock, chat, autor, usuario, responder, frase } = ctx
    const tipo = `mayor-${autor}` // cada persona lleva su propia racha
    exigirCupo(chat, tipo)
    const salieron = new Set()
    const sacar = () => { const n = elegir(TODOS.filter(x => !salieron.has(x))); salieron.add(n); return n }
    let actual = sacar()
    let racha = 0
    const imagen = async (clave, antes, estado, extra) => ({
      image: await dibujar(antes, actual, estado), mimetype: 'image/png', caption: frase(`juegos.${clave}`, { usuario, racha, numero: actual, segundos: SEGUNDOS, ...extra })
    })
    const record = async () => {
      const r = await anotarRecord(chat, 'mayor', usuario, racha)
      return { record: r.nuevo ? frase('juegos.recordNuevo') : frase('juegos.record', { usuario: r.usuario, puntos: r.puntos }) }
    }

    const partida = abrirPartida(chat, tipo, {
      segundos: SEGUNDOS,
      sueltas: (t, r) => r.autor === autor && !!respuestaDe(t),
      rendir: async r => r.autor === autor && frase('juegos.mayorTiempo', { usuario, racha, ...(await record()) }),
      alVencer: async () => sock.sendMessage(chat, { text: frase('juegos.mayorTiempo', { usuario, racha, ...(await record()) }) }),
      async alResponder(r) {
        const dijo = r.autor === autor && respuestaDe(r.texto)
        if (!dijo) return
        const antes = actual
        actual = sacar()
        const bien = dijo === (actual > antes ? 'mayor' : 'menor')
        if (bien) racha++
        if (!bien || salieron.size === TODOS.length) {
          partida.terminar()
          consola.resultado('exito', 'juegos/mayor', `${usuario} llegó a ${racha}`)
          await r.reaccionar(bien ? 'exito' : 'error')
          return r.responder(await imagen('mayorFin', antes, bien ? 'bien' : 'mal', { ...(await record()), premio: await premiar(r, 'mayor', { aciertos: racha }) }))
        }
        partida.escuchar(await r.responder(await imagen('mayorSigue', antes, 'bien')))
        partida.renovar()
      }
    })
    try {
      partida.escuchar(await responder(await imagen('mayor'), `mayor o menor, empieza en ${actual}`))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
