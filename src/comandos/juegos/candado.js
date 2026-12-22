import { abrirPartida, exigirCupo, mezclar } from '../../nucleo/juegos.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'

const INTENTOS = 7
const CIFRAS = 4
const MINUTOS = 5
const numero = t => /^\s*(\d)\s*(\d)\s*(\d)\s*(\d)\s*$/.exec(t)?.slice(1).join('')

// bien: en su lugar · casi: está en otro lugar · apagado: no está. La clave no repite cifras
const calificar = (intento, clave) => [...intento].map((n, i) => (n === clave[i] ? 'bien' : clave.includes(n) ? 'casi' : 'apagado'))

function dibujar({ clave, intentos }, abierto, final) {
  const filas = Array.from({ length: INTENTOS }, (_, f) => Array.from({ length: CIFRAS }, (_, c) => {
    const x = 130 + c * 118, y = 390 + f * 84
    const nota = intentos[f] && calificar(intentos[f], clave)[c]
    return `<rect x="${x}" y="${y}" width="106" height="74" rx="14" fill="${nota ? COLOR[nota] : COLOR.ficha}" stroke="${COLOR.borde}" stroke-width="3"/>${nota ? escrito(intentos[f][c], x + 53, y + 55, 50) : ''}`
  }).join('')).join('')
  const arco = `<path d="M300 222V172a60 60 0 0 1 120 0V${abierto ? 186 : 222}" fill="none" stroke="#b8bfd0" stroke-width="22" stroke-linecap="round"/>`
  const cuerpo = `<rect x="262" y="218" width="196" height="146" rx="26" fill="${abierto ? COLOR.bien : final ? COLOR.mal : COLOR.casi}"/>`
  return pantalla('Abre el candado', 1000, arco + cuerpo + escrito(abierto || final ? clave : '? ? ? ?', 360, 310, 52) + filas)
}

export default {
  nombre: 'candado',
  alias: ['clave', 'cajafuerte'],
  emoji: '🔐',
  descripcion: 'Descubran la clave de 4 números',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirCupo(chat, 'grupo')
    const juego = { clave: mezclar([...'0123456789']).slice(0, CIFRAS).join(''), intentos: [] }
    const imagen = async (texto, { abierto = false, final = false, ...variables } = {}) => ({
      image: await dibujar(juego, abierto, final), mimetype: 'image/png',
      caption: frase(`juegos.${texto}`, { clave: juego.clave, quedan: INTENTOS - juego.intentos.length, intentos: juego.intentos.length, ...variables })
    })
    const partida = abrirPartida(chat, 'grupo', {
      segundos: MINUTOS * 60,
      sueltas: t => !!numero(t),
      rendir: () => imagen('candadoFin', { final: true }),
      alVencer: async () => sock.sendMessage(chat, await imagen('candadoFin', { final: true })),
      async alResponder(r) {
        const n = numero(r.texto)
        if (!n) return
        if (new Set(n).size < CIFRAS) return r.responder(frase('juegos.candadoRepite'))
        if (juego.intentos.includes(n)) return r.reaccionar('repetido')
        juego.intentos.push(n)
        const abierto = n === juego.clave
        const quedan = INTENTOS - juego.intentos.length
        consola.resultado(abierto ? 'exito' : 'datos', 'juegos/candado', `${r.usuario}: ${n}, quedan ${quedan}`)
        if (abierto || !quedan) {
          partida.terminar()
          await r.reaccionar(abierto ? 'exito' : 'error')
          return r.responder(await imagen(abierto ? 'candadoGano' : 'candadoFin', { abierto, final: !abierto, usuario: r.usuario, premio: abierto ? await premiar(r, 'candado') : '' }))
        }
        partida.escuchar(await r.responder(await imagen('candadoSigue', { usuario: r.usuario })))
        partida.renovar()
      }
    })
    try {
      partida.escuchar(await responder(await imagen('candado'), `candado, la clave es ${juego.clave}`))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
