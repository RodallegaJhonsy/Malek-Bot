import { abrirPartida, leerContenido, partidaDe, sinRepetir } from '../../nucleo/juegos.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { dibujarSvg, FUENTE } from '../../utilidades/dibujo.js'
import { sinTildes } from '../../utilidades/textos.js'

const INTENTOS = 6
const MINUTOS = 10
const COLOR = { bien: '#2fa35b', casi: '#e0a526', mal: '#4a4e5c', vacio: '#242733', borde: '#3a3f50', tecla: '#6d7387' }
const TECLADO = ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm']

// bien: en su lugar · casi: está en otro lugar · mal: no está
function calificar(intento, secreta) {
  const r = [...intento].map((l, i) => (l === secreta[i] ? 'bien' : 'mal'))
  const sobran = [...secreta].filter((_, i) => r[i] !== 'bien')
  ;[...intento].forEach((l, i) => {
    if (r[i] === 'bien' || !sobran.includes(l)) return
    r[i] = 'casi'
    sobran.splice(sobran.indexOf(l), 1)
  })
  return r
}

function pantalla({ intentos, secreta }) {
  const letra = (t, x, y, tam) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FUENTE}" font-size="${tam}" fill="white">${t}</text>`
  const partes = []
  const estado = {}
  const orden = { mal: 0, casi: 1, bien: 2 }
  for (let f = 0; f < INTENTOS; f++) {
    const nota = intentos[f] && calificar(intentos[f], secreta)
    for (let c = 0; c < 5; c++) {
      const x = 80 + c * 112
      const y = 110 + f * 112
      const l = intentos[f]?.[c]
      if (l && (estado[l] === undefined || orden[nota[c]] > orden[estado[l]])) estado[l] = nota[c]
      partes.push(`<rect x="${x}" y="${y}" width="100" height="100" rx="16" fill="${nota ? COLOR[nota[c]] : COLOR.vacio}" stroke="${nota ? 'none' : COLOR.borde}" stroke-width="4"/>`)
      if (l) partes.push(letra(l.toUpperCase(), x + 50, y + 74, 68))
    }
  }
  TECLADO.forEach((fila, f) => {
    const ancho = 60
    const inicio = (720 - fila.length * ancho) / 2
    ;[...fila].forEach((l, i) => {
      const x = inicio + i * ancho + 3
      const y = 800 + f * 74
      partes.push(`<rect x="${x}" y="${y}" width="${ancho - 6}" height="66" rx="10" fill="${estado[l] ? COLOR[estado[l]] : COLOR.tecla}" ${estado[l] === 'mal' ? 'opacity="0.55"' : ''}/>`)
      partes.push(letra(l.toUpperCase(), x + ancho / 2 - 3, y + 46, 36))
    })
  })
  return dibujarSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1040" viewBox="0 0 720 1040"><rect width="720" height="1040" fill="#15171f"/>${letra('PALABRA SECRETA', 360, 74, 52)}${partes.join('')}</svg>`)
}

export default {
  nombre: 'palabra',
  alias: ['palabrasecreta', 'adivina'],
  emoji: '🔠',
  descripcion: 'Adivinen la palabra de 5 letras en 6 intentos',
  uso: '[intento]',

  async ejecutar(ctx) {
    const { sock, chat, datos, frase, responder, fallar } = ctx
    const abierta = partidaDe(chat, 'palabra')
    if (abierta) {
      // "!palabra perro" también sirve para intentar; "!palabra" sola vuelve a mostrar la pantalla
      if (datos[0]) return abierta.recibir({ ...ctx, texto: datos[0], reaccionar: async () => {} })
      return abierta.mostrar(responder)
    }
    if (datos[0]) fallar(frase('juegos.sinPalabra'))

    const { secretas, validas } = await leerContenido('palabras')
    const existen = new Set(validas.split(' '))
    const secreta = await sinRepetir(chat, 'palabra', secretas.split(' '))
    const juego = { secreta, intentos: [] }

    const enviar = async (responder, texto) => {
      const m = await responder({ image: await pantalla(juego), mimetype: 'image/png', caption: texto }, `intento ${juego.intentos.length} de ${INTENTOS}`)
      partida.escuchar(m)
      partida.renovar()
    }
    const partida = abrirPartida(chat, 'palabra', {
      segundos: MINUTOS * 60,
      alVencer: () => sock.sendMessage(chat, { text: frase('juegos.palabraVencio', { secreta: secreta.toUpperCase() }) }),
      rendir: () => frase('juegos.rendicion', { secreta: secreta.toUpperCase() }),
      async alResponder(r) {
        const intento = sinTildes(r.texto)
        if (!/^[a-zñ]+$/.test(intento)) return // un comentario, no un intento
        const avisar = async texto => partida.escuchar(await r.responder(texto))
        if (intento.length !== 5) return avisar(frase('juegos.cincoLetras'))
        if (juego.intentos.includes(intento)) return avisar(frase('juegos.repetida', { intento: intento.toUpperCase() }))
        if (!existen.has(intento)) return avisar(frase('juegos.noExiste', { intento: intento.toUpperCase() }))

        juego.intentos.push(intento)
        const gano = intento === secreta
        const quedan = INTENTOS - juego.intentos.length
        consola.resultado(gano ? 'exito' : 'datos', 'juegos/palabra', `${r.usuario}: ${intento}, quedan ${quedan}`)
        if (gano || !quedan) partida.terminar()
        const texto = gano ? 'palabraGano' : quedan ? 'palabraSigue' : 'palabraPerdio'
        const variables = { usuario: r.usuario, secreta: secreta.toUpperCase(), intentos: juego.intentos.length, quedan, premio: gano ? await premiar(r, 'palabra') : '' }
        if (gano) await r.reaccionar('exito')
        if (gano || !quedan) {
          return r.responder({ image: await pantalla(juego), mimetype: 'image/png', caption: frase(`juegos.${texto}`, variables) })
        }
        await enviar(r.responder, frase(`juegos.${texto}`, variables))
      }
    })
    partida.mostrar = responder => enviar(responder, frase('juegos.palabra', { quedan: INTENTOS - juego.intentos.length }))
    await partida.mostrar(responder).catch(e => { partida.terminar(); throw e })
  }
}
