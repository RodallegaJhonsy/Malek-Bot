import { abrirPartida, azar, elegir, exigirCupo } from '../../nucleo/juegos.js'
import { prepararDuelo } from '../../nucleo/duelo.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'

const MINUTOS = 3
const LINEAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
// De cada 100 jugadas, cuántas hace el bot sin pensar. En difícil nunca se equivoca
const DESCUIDOS = { facil: 60, normal: 25, dificil: 0 }

const lineaDe = t => LINEAS.find(([a, b, c]) => t[a] && t[a] === t[b] && t[a] === t[c])
const libres = t => t.flatMap((v, i) => (v ? [] : [i]))

// Mira todas las jugadas posibles hasta el final y se queda con las mejores
function valorar(t, turno, yo, fondo = 0) {
  if (lineaDe(t)) return turno === yo ? fondo - 10 : 10 - fondo // ganó quien acaba de jugar
  const opciones = libres(t)
  if (!opciones.length) return 0
  const notas = opciones.map(i => valorar(t.with(i, turno), turno === 'X' ? 'O' : 'X', yo, fondo + 1))
  return turno === yo ? Math.max(...notas) : Math.min(...notas)
}
function jugadaDelBot(t, nivel) {
  const opciones = libres(t)
  if (azar(100) < DESCUIDOS[nivel]) return elegir(opciones)
  const notas = opciones.map(i => valorar(t.with(i, 'O'), 'X', 'O'))
  return elegir(opciones.filter((_, k) => notas[k] === Math.max(...notas)))
}

function dibujar(t) {
  const gano = lineaDe(t)
  return pantalla('Tres en raya', 780, t.map((v, i) => {
    const x = 60 + (i % 3) * 204, y = 116 + Math.floor(i / 3) * 204
    const cx = x + 96, cy = y + 96
    const figura = v === 'X' ? `<path d="M${cx - 46} ${cy - 46}l92 92m0-92l-92 92" stroke="#e5484d" stroke-width="22" stroke-linecap="round"/>`
      : v === 'O' ? `<circle cx="${cx}" cy="${cy}" r="50" fill="none" stroke="#3e7bfa" stroke-width="22"/>`
        : escrito(i + 1, cx, cy + 26, 72, 'opacity="0.28"')
    return `<rect x="${x}" y="${y}" width="192" height="192" rx="26" fill="${gano?.includes(i) ? COLOR.bien : COLOR.ficha}" stroke="${COLOR.borde}" stroke-width="4"/>${gano?.includes(i) ? figura.replace(/#e5484d|#3e7bfa/, 'white') : figura}`
  }).join(''))
}

export default {
  nombre: 'tictactoe',
  alias: ['triqui', 'tresenraya', 'ttt'],
  emoji: '⭕',
  descripcion: 'Tres en raya contra el bot o un amigo',
  uso: '[@amigo | facil | dificil]',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirCupo(chat, 'tictactoe')
    const duelo = await prepararDuelo(ctx)
    const { contraBot, nivel, mentions } = duelo
    const nombres = { X: duelo.nombres[1], O: duelo.nombres[2] }
    const fichaDe = r => ({ 1: 'X', 2: 'O' })[duelo.ladoDe(r)]
    let tablero = Array(9).fill('')
    let turno = 'X'
    const imagen = async (clave, extra) => ({
      image: await dibujar(tablero), mimetype: 'image/png', mentions,
      caption: frase(`juegos.${clave}`, { x: nombres.X, o: nombres.O, turno: nombres[turno], ficha: turno === 'X' ? '❌' : '⭕', ...extra })
    })
    const jugar = casilla => { tablero = tablero.with(casilla, turno); turno = turno === 'X' ? 'O' : 'X' }
    const otro = f => (f === 'X' ? 'O' : 'X')

    const partida = abrirPartida(chat, 'tictactoe', {
      segundos: MINUTOS * 60,
      sueltas: (t, r) => /^\s*[1-9]\s*$/.test(t) && fichaDe(r) === turno,
      rendir: r => fichaDe(r) && imagen('tictactoeRendicion', { ganador: nombres[otro(fichaDe(r))] }),
      alVencer: async () => sock.sendMessage(chat, await imagen('tictactoeTiempo', { ganador: nombres[otro(turno)] })),
      async alResponder(r) {
        const casilla = Number(/^\s*([1-9])\s*$/.exec(r.texto)?.[1]) - 1
        const suya = fichaDe(r)
        if (Number.isNaN(casilla) || !suya) return
        if (suya !== turno) return r.reaccionar('espera')
        if (tablero[casilla]) return r.reaccionar('repetido')
        jugar(casilla)
        if (contraBot && !lineaDe(tablero) && libres(tablero).length) jugar(jugadaDelBot(tablero, nivel))

        const gano = lineaDe(tablero) && otro(turno)
        if (gano || !libres(tablero).length) {
          partida.terminar()
          consola.resultado('exito', 'juegos/tictactoe', gano ? `ganó ${nombres[gano]}` : 'empate')
          const clave = !gano ? 'tictactoeEmpate' : gano === 'O' && contraBot ? 'tictactoePerdio' : 'tictactoeGano'
          const premio = clave === 'tictactoeGano' ? await premiar(r, 'tictactoe', { nivel, amigo: !contraBot, rival: contraBot ? undefined : gano === 'X' ? mentions[0] : ctx.autor }) : ''
          return r.responder(await imagen(clave, { ganador: nombres[gano], premio }))
        }
        partida.escuchar(await r.responder(await imagen('tictactoeSigue')))
        partida.renovar()
      }
    })
    try {
      partida.escuchar(await responder(await imagen('tictactoe', { minutos: MINUTOS }), 'tres en raya'))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
