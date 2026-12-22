import { abrirPartida, azar, elegir, exigirCupo } from '../../nucleo/juegos.js'
import { prepararDuelo } from '../../nucleo/duelo.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { duenoDe, esReina, mejoresTurnos, mover, pasosDe, tableroInicial, turnosDe } from '../../utilidades/damas.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'

const MINUTOS = 5
const SIN_COMER = 40 // jugadas seguidas sin comer: empate
const LETRAS = 'ABCDEFGH'
// Cuántas jugadas mira el bot hacia adelante, y cada cuántas de 100 se descuida
const NIVELES = { facil: { fondo: 1, descuidos: 35 }, normal: { fondo: 3, descuidos: 8 }, dificil: { fondo: 6, descuidos: 0 } }
const FICHA = { 1: ['#f2f2f5', '#b9bdca'], 2: ['#e5484d', '#8f2327'] }
const CORONA = 'M-22 14L-27-13L-12-2L0-21L12-2L27-13L22 14Z'

function dibujar(t, lado, { ultimo = [], mueven = [] } = {}) {
  const c = 640 / lado
  const casillas = t.map((f, i) => {
    const x = 56 + (i % lado) * c, y = 110 + Math.floor(i / lado) * c
    const oscura = (Math.floor(i / lado) + i % lado) % 2
    const cx = x + c / 2, cy = y + c / 2, r = c * 0.36
    return `<rect x="${x}" y="${y}" width="${c}" height="${c}" fill="${ultimo.includes(i) ? '#7a6a35' : oscura ? '#3b4157' : '#cfd3df'}"/>` + (!f ? '' :
      `<circle cx="${cx}" cy="${cy + r * 0.13}" r="${r}" fill="${FICHA[duenoDe(f)][1]}"/><circle cx="${cx}" cy="${cy - r * 0.05}" r="${r}" fill="${FICHA[duenoDe(f)][0]}" stroke="${mueven.includes(i) ? COLOR.bien : 'none'}" stroke-width="7"/>` +
      (esReina(f) ? `<path transform="translate(${cx} ${cy}) scale(${c / 107})" d="${CORONA}" fill="${COLOR.casi}" stroke="#15171f" stroke-width="3"/>` : ''))
  }).join('')
  const guias = Array.from({ length: lado }, (_, i) =>
    escrito(LETRAS[i], 56 + (i + 0.5) * c, 790, 32) + escrito(lado - i, 28, 110 + (i + 0.5) * c + 11, 32)).join('')
  return pantalla('Damas', 810, casillas + guias)
}

export default {
  nombre: 'damas',
  alias: ['fichas', 'checkers'],
  emoji: '♟️',
  descripcion: 'Damas sencillas contra el bot o un amigo',
  uso: '[@amigo | facil | dificil] [grande]',

  async ejecutar(ctx) {
    const { sock, chat, datos, responder, frase } = ctx
    exigirCupo(chat, 'damas')
    const duelo = await prepararDuelo(ctx)
    const { contraBot, nombres, mentions, ladoDe } = duelo
    const lado = datos.some(d => /^grande$/i.test(d)) ? 8 : 6
    let t = tableroInicial(lado)
    let turno = 1
    let cadena // la ficha que tiene que seguir comiendo
    let ultimo = []
    let sinComer = 0

    const nombreDe = i => `${LETRAS[i % lado]}${lado - Math.floor(i / lado)}`
    const casillaDe = s => {
      const c = LETRAS.indexOf(s[0].toUpperCase()), f = lado - Number(s[1])
      return c >= 0 && c < lado && f >= 0 && f < lado ? f * lado + c : -1
    }
    // "b2 a3", "b2a3", "b2-a3" o solo "b2"
    const jugadaDe = x => /^\s*([a-h][1-8])(?:\s*(?:,|-|>|→|\ba\b)?\s*([a-h][1-8]))?\s*$/i.exec(x)?.slice(1).filter(Boolean).map(casillaDe)
    const pasos = i => (duenoDe(t[i]) !== turno || (cadena !== undefined && cadena !== i) ? [] : pasosDe(t, lado, i, cadena !== undefined))
    const cuantas = yo => t.filter(f => duenoDe(f) === yo).length
    const mueven = () => t.flatMap((_, i) => (pasos(i).length ? [i] : []))

    const imagen = async (clave, variables, final) => ({
      image: await dibujar(t, lado, { ultimo, mueven: final ? [] : mueven() }), mimetype: 'image/png', mentions,
      caption: frase(`juegos.${clave}`, {
        uno: nombres[1], dos: nombres[2], turno: nombres[turno], ficha: turno === 1 ? '⚪' : '🔴',
        fichas1: cuantas(1), fichas2: cuantas(2), minutos: MINUTOS, ...variables
      })
    })
    const jugar = (de, paso) => {
      const m = mover(t, lado, de, paso)
      t = m.t
      ultimo = ultimo.length && cadena === de ? [...ultimo, paso.a] : [de, paso.a]
      sinComer = paso.come === undefined ? sinComer + 1 : 0
      const sigue = paso.come === undefined || m.coronada ? [] : pasosDe(t, lado, paso.a, true)
      cadena = sigue.length ? paso.a : undefined
      if (sigue.length === 1) return jugar(paso.a, sigue[0]) // si solo hay una forma de seguir, sigue solo
      if (!sigue.length) turno = 3 - turno
    }
    const jugarBot = () => {
      const { fondo, descuidos } = NIVELES[duelo.nivel]
      const todos = turnosDe(t, lado, 2)
      const x = azar(100) < descuidos ? elegir(todos) : elegir(mejoresTurnos(t, lado, 2, lado === 8 ? Math.min(fondo, 5) : fondo))
      t = x.t
      ultimo = x.camino
      sinComer = x.comidas ? 0 : sinComer + 1
      turno = 1
      return frase(x.comidas ? 'juegos.damasBotComio' : 'juegos.damasBotMovio', { de: nombreDe(x.camino[0]), a: nombreDe(x.camino.at(-1)), comidas: x.comidas })
    }
    // Pierde quien no puede mover: porque no le quedan fichas o porque está encerrado
    const ganador = () => (cadena === undefined && !turnosDe(t, lado, turno).length ? 3 - turno : 0)

    const partida = abrirPartida(chat, 'damas', {
      segundos: MINUTOS * 60,
      sueltas: (x, r) => !!jugadaDe(x) && !!ladoDe(r),
      rendir: r => ladoDe(r) && imagen('damasRendicion', { ganador: nombres[3 - ladoDe(r)] }, true),
      alVencer: async () => sock.sendMessage(chat, await imagen('damasTiempo', { ganador: nombres[3 - turno] }, true)),
      async alResponder(r) {
        const casillas = jugadaDe(r.texto)
        const suyo = ladoDe(r)
        if (!casillas || !suyo) return
        if (suyo !== turno) return r.reaccionar('espera')
        const [de, a] = casillas
        const opciones = pasos(de)
        const paso = a === undefined && opciones.length === 1 ? opciones[0] : opciones.find(p => p.a === a)
        if (!paso) {
          await r.reaccionar('error')
          const puede = opciones.map(p => nombreDe(p.a)).join(', ')
          return partida.escuchar(await r.responder(puede
            ? frase('juegos.damasPuede', { de: nombreDe(de), puede })
            : frase('juegos.damasNoPuede', { mueven: mueven().map(nombreDe).join(', ') })))
        }
        jugar(de, paso)
        const delBot = contraBot && turno === 2 && cadena === undefined && !ganador() ? jugarBot() : ''
        const gano = ganador()
        if (gano || sinComer >= SIN_COMER) {
          partida.terminar()
          consola.resultado('exito', 'juegos/damas', gano ? `ganó ${nombres[gano]}` : 'empate')
          const humano = gano && !(gano === 2 && contraBot)
          const premio = humano ? await premiar(r, 'damas', { nivel: duelo.nivel, amigo: !contraBot, rival: contraBot ? undefined : gano === 1 ? mentions[0] : ctx.autor }) : ''
          return r.responder(await imagen(!gano ? 'damasEmpate' : humano ? 'damasGano' : 'damasPerdio', { ganador: nombres[gano], premio }, true))
        }
        partida.escuchar(await r.responder(await imagen(cadena === undefined ? 'damasSigue' : 'damasCadena', { delBot, de: cadena === undefined ? '' : nombreDe(cadena) })))
        partida.renovar()
      }
    })
    try {
      partida.escuchar(await responder(await imagen('damas'), 'damas'))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
