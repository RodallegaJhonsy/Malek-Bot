import { abrirPartida, azar, elegir, exigirCupo } from '../../nucleo/juegos.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'
import { identidades } from '../../utilidades/lectura.js'
import { arroba, buscarPersonas, mismaPersona } from '../../utilidades/personas.js'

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
    const { sock, msg, chat, autor, usuario, datos, datosGrupo, idsDelBot, responder, frase, fallar, ajustes } = ctx
    exigirCupo(chat, 'tictactoe')
    const gente = (await datosGrupo())?.participants ?? []
    const mios = [autor, ...identidades(msg.key)]
    let rival = buscarPersonas(gente, msg, datos)[0]
    if (!rival && datos.some(d => d.startsWith('@'))) fallar(frase('juegos.tictactoeNoEsta'))
    if (rival && mismaPersona(rival, mios)) fallar(frase('juegos.tictactoeSolo'))
    if (rival && mismaPersona(rival, idsDelBot)) rival = undefined
    const nivel = /^f[aá]cil/i.test(datos[0]) ? 'facil' : /^dif[ií]cil/i.test(datos[0]) ? 'dificil' : 'normal'

    const nombres = { X: usuario, O: rival ? arroba(rival) : ajustes.nombreBot }
    const mentions = rival ? [rival.id] : []
    let tablero = Array(9).fill('')
    let turno = 'X'
    const fichaDe = r => {
      const ids = [r.autor, ...(r.ids ?? [])]
      return ids.some(id => mios.includes(id)) ? 'X' : rival && mismaPersona(rival, ids) ? 'O' : undefined
    }
    const imagen = async (clave, extra) => ({
      image: await dibujar(tablero), mimetype: 'image/png', mentions,
      caption: frase(`juegos.${clave}`, { x: nombres.X, o: nombres.O, turno: nombres[turno], ficha: turno === 'X' ? '❌' : '⭕', ...extra })
    })
    const jugar = casilla => { tablero = tablero.with(casilla, turno); turno = turno === 'X' ? 'O' : 'X' }
    const otro = f => (f === 'X' ? 'O' : 'X')

    const partida = abrirPartida(chat, 'tictactoe', {
      segundos: MINUTOS * 60,
      sueltas: (t, r) => /^\s*[1-9]\s*$/.test(t) && fichaDe(r) === turno,
      rendir: r => fichaDe({ ...r, ids: identidades(r.msg.key) }) && imagen('tictactoeRendicion', { ganador: nombres[otro(fichaDe({ ...r, ids: identidades(r.msg.key) }))] }),
      alVencer: async () => sock.sendMessage(chat, await imagen('tictactoeTiempo', { ganador: nombres[otro(turno)] })),
      async alResponder(r) {
        const casilla = Number(/^\s*([1-9])\s*$/.exec(r.texto)?.[1]) - 1
        const suya = fichaDe(r)
        if (Number.isNaN(casilla) || !suya) return
        if (suya !== turno) return r.reaccionar('espera')
        if (tablero[casilla]) return r.reaccionar('repetido')
        jugar(casilla)
        if (!rival && !lineaDe(tablero) && libres(tablero).length) jugar(jugadaDelBot(tablero, nivel))

        const gano = lineaDe(tablero) && otro(turno)
        if (gano || !libres(tablero).length) {
          partida.terminar()
          consola.resultado('exito', 'juegos/tictactoe', gano ? `ganó ${nombres[gano]}` : 'empate')
          const clave = !gano ? 'tictactoeEmpate' : gano === 'O' && !rival ? 'tictactoePerdio' : 'tictactoeGano'
          return r.responder(await imagen(clave, { ganador: nombres[gano] }))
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
