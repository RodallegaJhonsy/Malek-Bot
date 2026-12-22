import { abrirPartida, azar, elegir, exigirCupo } from '../../nucleo/juegos.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'

const TIROS = 5
const SEGUNDOS = 60
const ZONAS = [1, 2, 3, 4, 5, 6] // 1-3 arriba, 4-6 abajo; de izquierda a derecha
const columna = z => (z - 1) % 3
const centro = z => ({ x: 170 + columna(z) * 190, y: z <= 3 ? 222 : 382 })

// El portero se lanza a una zona; a veces alcanza la otra altura del mismo lado
const ataja = (portero, tiro) => portero === tiro || (columna(portero) === columna(tiro) && azar(100) < 45)
// Se fija en dónde pateas: si repites mucho una zona, la adivina más
const lanzarse = tiros => (tiros.length && azar(100) < 30 ? elegir(tiros) : elegir(ZONAS))

const puntos = (lista, y, nombre) => escrito(nombre, 190, y + 11, Math.min(32, 300 / (nombre.length * 0.56))) +
  Array.from({ length: Math.max(TIROS, lista.length) }, (_, i) => `<circle cx="${390 + i * Math.min(56, 300 / Math.max(TIROS, lista.length))}" cy="${y}" r="${lista.length > 6 ? 14 : 20}" fill="${lista[i] === undefined ? COLOR.ficha : lista[i] ? COLOR.bien : COLOR.mal}" stroke="${COLOR.borde}" stroke-width="3"/>`).join('')

function figura(z) {
  const { x, y } = centro(z)
  const giro = [-52, 0, 52][columna(z)]
  const alto = z <= 3 ? -8 : 22
  return `<g transform="translate(${x} ${y + alto}) rotate(${giro})"><path d="M-14-26L-40-72M14-26L40-72" stroke="#e0a526" stroke-width="17" stroke-linecap="round"/><circle cx="-41" cy="-76" r="13" fill="white"/><circle cx="41" cy="-76" r="13" fill="white"/><rect x="-25" y="-34" width="50" height="62" rx="14" fill="#e0a526"/><path d="M-12 28L-20 70M12 28L20 70" stroke="#15171f" stroke-width="17" stroke-linecap="round"/><circle cx="0" cy="-55" r="20" fill="#d9a679"/></g>`
}
const balon = (x, y, r = 26) => `<circle cx="${x}" cy="${y}" r="${r}" fill="white" stroke="#15171f" stroke-width="4"/><path d="M${x} ${y - r * 0.42}l${r * 0.4} ${r * 0.3}l${-r * 0.15} ${r * 0.47}h${-r * 0.5}l${-r * 0.15} ${-r * 0.47}Z" fill="#15171f"/>`

function dibujar({ mios, suyos, nombre, bot }, jugada) {
  const red = Array.from({ length: 19 }, (_, i) => `M${80 + i * 31} 140V462`).join('') + Array.from({ length: 11 }, (_, i) => `M75 ${140 + i * 32}H645`).join('')
  const zonas = ZONAS.map(z => {
    const { x, y } = centro(z)
    const marcada = jugada?.tiro === z
    return `<rect x="${x - 90}" y="${y - 76}" width="180" height="152" rx="12" fill="${marcada ? (jugada.gol ? COLOR.bien : COLOR.mal) : 'white'}" opacity="${marcada ? 0.75 : 0.06}"/>${marcada ? '' : escrito(z, x, y + 22, 62, `opacity="${jugada ? 0.25 : 0.8}"`)}`
  }).join('')
  const pelota = jugada ? centro(jugada.tiro) : { x: 360, y: 524 }
  return pantalla('Duelo de penales', 730, `<rect x="0" y="462" width="720" height="110" fill="#2f7d46"/><rect x="75" y="140" width="570" height="322" fill="#1d2a44"/><path d="${red}" stroke="white" stroke-width="1.5" opacity="0.2"/>${zonas}<path d="M70 466V136H650V466" fill="none" stroke="white" stroke-width="14" stroke-linejoin="round"/>${figura(jugada?.portero ?? 5)}${balon(pelota.x, pelota.y)}${puntos(mios, 612, nombre)}${puntos(suyos, 676, bot)}`)
}

export default {
  nombre: 'penales',
  alias: ['penal', 'penalti'],
  emoji: '⚽',
  descripcion: 'Tanda de penales contra el bot',

  async ejecutar(ctx) {
    const { sock, chat, autor, usuario, responder, frase, ajustes } = ctx
    const tipo = `penales-${autor}`
    exigirCupo(chat, tipo)
    const juego = { mios: [], suyos: [], nombre: usuario.replace(/[^\p{Script=Latin}\p{N} .-]/gu, '').trim().slice(0, 16) || 'Tú', bot: ajustes.nombreBot }
    const tiros = []
    const goles = lista => lista.filter(Boolean).length
    const imagen = async (clave, jugada, variables) => ({
      image: await dibujar(juego, jugada), mimetype: 'image/png',
      caption: frase(`juegos.${clave}`, { usuario, tiros: TIROS, segundos: SEGUNDOS, yo: goles(juego.mios), bot: goles(juego.suyos), ...variables })
    })
    // ¿Ya se sabe quién gana? Antes del quinto, si no alcanzan los tiros que faltan; después, a muerte súbita
    const decidido = () => {
      const van = juego.mios.length
      const faltan = Math.max(0, TIROS - van)
      return Math.abs(goles(juego.mios) - goles(juego.suyos)) > faltan
    }
    const partida = abrirPartida(chat, tipo, {
      segundos: SEGUNDOS,
      sueltas: (t, r) => r.autor === autor && /^\s*[1-6]\s*$/.test(t),
      rendir: r => r.autor === autor && frase('juegos.penalesFin', { usuario, yo: goles(juego.mios), bot: goles(juego.suyos) }),
      alVencer: () => sock.sendMessage(chat, { text: frase('juegos.penalesFin', { usuario, yo: goles(juego.mios), bot: goles(juego.suyos) }) }),
      async alResponder(r) {
        const tiro = Number(/^\s*([1-6])\s*$/.exec(r.texto)?.[1])
        if (r.autor !== autor || !tiro) return
        const portero = lanzarse(tiros)
        const gol = !ataja(portero, tiro)
        tiros.push(tiro)
        juego.mios.push(gol)
        const golDelBot = azar(100) < 72
        juego.suyos.push(golDelBot)
        const jugada = { tiro, portero, gol }
        const que = { tuyo: frase(gol ? 'juegos.penalGol' : 'juegos.penalAtajado'), suyo: frase(golDelBot ? 'juegos.penalBotGol' : 'juegos.penalBotFallo') }
        if (decidido()) {
          partida.terminar()
          const gano = goles(juego.mios) > goles(juego.suyos)
          consola.resultado('exito', 'juegos/penales', `${usuario} ${goles(juego.mios)} - ${goles(juego.suyos)} bot`)
          return r.responder(await imagen(gano ? 'penalesGano' : 'penalesPerdio', jugada, { ...que, premio: gano ? await premiar(r, 'penales') : '' }))
        }
        const subita = juego.mios.length >= TIROS ? frase('juegos.penalSubita') : frase('juegos.penalNumero', { numero: juego.mios.length + 1, tiros: TIROS })
        partida.escuchar(await r.responder(await imagen('penalesSigue', jugada, { ...que, subita })))
        partida.renovar()
      }
    })
    try {
      partida.escuchar(await responder(await imagen('penales'), 'tanda de penales'))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
