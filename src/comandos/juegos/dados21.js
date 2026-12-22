import { abrirPartida, azar, exigirCupo } from '../../nucleo/juegos.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'
import { sinTildes } from '../../utilidades/textos.js'

const SEGUNDOS = 60
const BANCA = 17 // el bot lanza hasta llegar a 17 o más. Jugando bien se gana casi la mitad de las veces
const PUNTOS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }
const dado = () => azar(6) + 1
const suma = d => d.reduce((a, b) => a + b, 0)
const jugadaDe = t => {
  const r = /^(otro|otra|lanzar|lanzo|tirar|tiro|mas|dale|pido)$|^(planto|me planto|plantarse|paro|quieto|me quedo|basta)$/.exec(sinTildes(t).replace(/[!.]+$/, ''))
  return r && (r[1] ? 'otro' : 'planto')
}

function fila(dados, y, nombre, color) {
  const lado = Math.min(84, 660 / Math.max(dados.length, 1) - 10)
  return `<rect x="20" y="${y}" width="680" height="230" rx="26" fill="${COLOR.ficha}" stroke="${color}" stroke-width="5"/>` +
    escrito(`${nombre}: ${suma(dados)}`, 360, y + 62, Math.min(44, 620 / ((nombre.length + 4) * 0.56))) +
    dados.map((n, i) => {
      const x = 360 + (i - (dados.length - 1) / 2) * (lado + 10)
      const cy = y + 148
      return `<rect x="${x - lado / 2}" y="${cy - lado / 2}" width="${lado}" height="${lado}" rx="${lado * 0.2}" fill="white"/>` +
        PUNTOS[n].map(([a, b]) => `<circle cx="${x + a * lado * 0.27}" cy="${cy + b * lado * 0.27}" r="${lado * 0.095}" fill="#15171f"/>`).join('')
    }).join('')
}

export default {
  nombre: 'dados21',
  alias: ['veintiuno', '21'],
  emoji: '🎰',
  descripcion: 'Lanza dados y acércate a 21 sin pasarte',

  async ejecutar(ctx) {
    const { sock, chat, autor, usuario, responder, frase, ajustes } = ctx
    const tipo = `dados21-${autor}` // cada persona juega su propia mano contra el bot
    exigirCupo(chat, tipo)
    const mios = [dado(), dado(), dado()]
    const banca = []
    // La letra de las pantallas no trae emojis ni letras raras
    const nombre = usuario.replace(/[^\p{Script=Latin}\p{N} .-]/gu, '').trim().slice(0, 18) || 'Tú'
    const imagen = async (clave, colores = [COLOR.borde, COLOR.borde], premio = '') => ({
      image: await pantalla('Veintiuno', banca.length ? 610 : 360, fila(mios, 106, nombre, colores[0]) + (banca.length ? fila(banca, 356, ajustes.nombreBot, colores[1]) : '')),
      mimetype: 'image/png',
      caption: frase(`juegos.${clave}`, { usuario, total: suma(mios), banca: suma(banca), segundos: SEGUNDOS, premio })
    })
    // Se planta: ahora lanza el bot y se comparan
    // Solo paga si el jugador se plantó: perder el tiempo o rendirse no da monedas
    async function comparar(pagar = false) {
      while (suma(banca) < BANCA) banca.push(dado())
      const yo = suma(mios), bot = suma(banca)
      const gano = bot > 21 || yo > bot
      consola.resultado('exito', 'juegos/dados21', `${usuario} ${yo}, bot ${bot}`)
      if (yo === bot) return imagen('dados21Empate', [COLOR.casi, COLOR.casi])
      return imagen(gano ? 'dados21Gano' : 'dados21Perdio', gano ? [COLOR.bien, COLOR.mal] : [COLOR.mal, COLOR.bien], gano && pagar ? await premiar(ctx, 'dados21') : '')
    }

    const partida = abrirPartida(chat, tipo, {
      segundos: SEGUNDOS,
      sueltas: (t, r) => r.autor === autor && !!jugadaDe(t),
      rendir: r => r.autor === autor && comparar(),
      alVencer: async () => sock.sendMessage(chat, await comparar()),
      async alResponder(r) {
        const jugada = r.autor === autor && jugadaDe(r.texto)
        if (!jugada) return
        if (jugada === 'otro') mios.push(dado())
        const total = suma(mios)
        if (jugada === 'planto' || total >= 21) {
          partida.terminar()
          return r.responder(total > 21 ? await imagen('dados21SePaso', [COLOR.mal]) : await comparar(true))
        }
        partida.escuchar(await r.responder(await imagen('dados21Sigue')))
        partida.renovar()
      }
    })
    try {
      partida.escuchar(await responder(await imagen('dados21'), `veintiuno, empieza con ${suma(mios)}`))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
