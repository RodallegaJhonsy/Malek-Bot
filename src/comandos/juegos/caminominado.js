import { abrirPartida, exigirCupo, LETRAS, letraDe, mezclar } from '../../nucleo/juegos.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, COLOR_LETRA, escrito, pantalla } from '../../utilidades/dibujo.js'

// Trampas de cada fila, de abajo hacia arriba. Con 4 vidas se llega al final más o menos la mitad de las veces
const TRAMPAS = [1, 1, 1, 2, 2, 3]
const VIDAS = 4
const MINUTOS = 3

const bomba = (x, y) => `<circle cx="${x}" cy="${y + 6}" r="25" fill="#15171f"/><path d="M${x + 16} ${y - 12}q8-18 22-14" fill="none" stroke="#15171f" stroke-width="7" stroke-linecap="round"/><circle cx="${x + 40}" cy="${y - 27}" r="7" fill="${COLOR.casi}"/><circle cx="${x - 9}" cy="${y - 3}" r="6" fill="white" opacity="0.5"/>`
const visto = (x, y) => `<path d="M${x - 24} ${y + 2}l17 18l32-38" fill="none" stroke="white" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`
const corazon = (x, lleno) => `<path transform="translate(${x} 118) scale(1.7)" d="M0 6C-3-3-14-3-14 6C-14 14-4 19 0 24C4 19 14 14 14 6C14-3 3-3 0 6Z" fill="${lleno ? '#e5484d' : COLOR.ficha}" stroke="${COLOR.borde}" stroke-width="1.5"/>`

function dibujar({ filas, fila: actual, vidas }, final) {
  const casillas = filas.flatMap((casillasDeFila, f) => casillasDeFila.map((c, i) => {
    const x = 44 + i * 160, y = 186 + (filas.length - 1 - f) * 116
    const turno = f === actual && !final
    const destapada = c.pisada || (final && c.trampa)
    const color = c.pisada ? (c.trampa ? COLOR.mal : COLOR.bien) : destapada ? '#7a3b3a' : turno ? COLOR_LETRA[LETRAS[i]] : COLOR.ficha
    const dentro = destapada ? (c.trampa ? bomba : visto)(x + 76, y + 52) : turno ? escrito(LETRAS[i], x + 76, y + 72, 56) : ''
    return `<rect x="${x}" y="${y}" width="152" height="104" rx="20" fill="${color}" stroke="${COLOR.borde}" stroke-width="4"/>${dentro}`
  })).join('')
  return pantalla('Camino peligroso', 890, Array.from({ length: VIDAS }, (_, i) => corazon(360 + (i - (VIDAS - 1) / 2) * 64, i < vidas)).join('') + casillas)
}

export default {
  nombre: 'caminominado',
  alias: ['camino', 'minas'],
  emoji: '💣',
  descripcion: 'Crucen el camino sin pisar las trampas',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirCupo(chat, 'grupo')
    const juego = {
      filas: TRAMPAS.map(n => mezclar(LETRAS.map((_, i) => ({ trampa: i < n })))),
      fila: 0,
      vidas: VIDAS
    }
    const imagen = async (clave, variables, final) => ({
      image: await dibujar(juego, final), mimetype: 'image/png',
      caption: frase(`juegos.${clave}`, {
        vidas: juego.vidas, fila: juego.fila + 1, filas: TRAMPAS.length,
        trampas: juego.filas[juego.fila]?.filter(c => c.trampa && !c.pisada).length, ...variables
      })
    })
    const partida = abrirPartida(chat, 'grupo', {
      segundos: MINUTOS * 60,
      sueltas: t => !!letraDe(t),
      rendir: () => imagen('caminoTiempo', {}, true),
      alVencer: async () => sock.sendMessage(chat, await imagen('caminoTiempo', {}, true)),
      async alResponder(r) {
        const letra = letraDe(r.texto)
        if (!letra) return
        const casilla = juego.filas[juego.fila][LETRAS.indexOf(letra)]
        if (casilla.pisada) return r.reaccionar('repetido')
        casilla.pisada = true
        if (casilla.trampa) juego.vidas--
        else juego.fila++
        const gano = juego.fila === TRAMPAS.length
        consola.resultado(casilla.trampa ? 'datos' : 'exito', 'juegos/caminominado', `${r.usuario}: ${letra}, vidas ${juego.vidas}`)
        if (gano || !juego.vidas) partida.terminar()
        await r.reaccionar(casilla.trampa ? 'explota' : 'exito')
        const clave = gano ? 'caminoGano' : !juego.vidas ? 'caminoPerdio' : casilla.trampa ? 'caminoTrampa' : 'caminoSigue'
        const m = await r.responder(await imagen(clave, { usuario: r.usuario, premio: gano ? await premiar(r, 'caminominado') : '' }, gano || !juego.vidas))
        if (!partida.viva) return
        partida.escuchar(m)
        partida.renovar()
      }
    })
    try {
      partida.escuchar(await responder(await imagen('camino'), 'camino peligroso'))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
