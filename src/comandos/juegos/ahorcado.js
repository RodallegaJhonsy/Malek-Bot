import { abrirPartida, exigirCupo, leerContenido, sinRepetir } from '../../nucleo/juegos.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'
import { sinTildes } from '../../utilidades/textos.js'

const ERRORES = 6
const MINUTOS = 5
const TECLADO = ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm']

// Cada error dibuja una parte
const CUERPO = [
  '<circle cx="450" cy="226" r="42"/>',
  '<path d="M450 268V380"/>',
  '<path d="M450 296L396 344"/>',
  '<path d="M450 296L504 344"/>',
  '<path d="M450 380L404 448"/>',
  '<path d="M450 380L496 448"/>'
]
const CARA_TRISTE = '<path stroke-width="5" d="M430 212l10 10m0-10l-10 10M460 212l10 10m0-10l-10 10M434 248q16-14 32 0"/>'

function dibujar({ palabra, letras, fallos, final }) {
  const visibles = sinTildes(palabra)
  const paso = Math.min(76, 680 / palabra.length)
  const casillas = [...palabra].map((l, i) => {
    const x = 360 + (i - (palabra.length - 1) / 2) * paso
    const salio = letras.has(visibles[i])
    return `<rect x="${x - paso * 0.42}" y="612" width="${paso * 0.84}" height="7" rx="3" fill="${COLOR.borde}"/>` +
      (salio || final ? escrito(l.toUpperCase(), x, 598, paso * 0.82, salio ? '' : `style="fill:${COLOR.mal}"`) : '')
  }).join('')
  const teclas = TECLADO.map((fila, f) => [...fila].map((l, i) => {
    const x = (720 - fila.length * 64) / 2 + i * 64 + 3
    const y = 662 + f * 74
    const color = !letras.has(l) ? '#6d7387' : visibles.includes(l) ? COLOR.bien : COLOR.mal
    return `<rect x="${x}" y="${y}" width="58" height="66" rx="10" fill="${color}"/>${escrito(l.toUpperCase(), x + 29, y + 46, 36)}`
  }).join('')).join('')
  const trazo = (contenido, color) => `<g fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">${contenido}</g>`
  return pantalla('El ahorcado', 900,
    trazo('<path d="M190 500H370M240 500V130H450V184M240 190L300 130"/>', '#8a6a4a') +
    trazo(CUERPO.slice(0, fallos).join('') + (fallos >= ERRORES ? CARA_TRISTE : ''), 'white') + casillas + teclas)
}

// Palabras con pista: las de las definiciones y las de las categorías de !intruso
async function escoger(chat) {
  const sirve = p => /^[a-zñ]{4,12}$/.test(sinTildes(p))
  const todas = new Map()
  for (const c of await leerContenido('categorias')) for (const p of c.palabras.filter(sirve)) todas.set(p.toLowerCase(), c.que)
  for (const d of await leerContenido('definiciones')) if (sirve(d.palabra)) todas.set(d.palabra, d.tema)
  const palabra = await sinRepetir(chat, 'ahorcado', [...todas.keys()])
  return { palabra, pista: todas.get(palabra) }
}

export default {
  nombre: 'ahorcado',
  alias: ['colgado', 'hangman'],
  emoji: '🪢',
  descripcion: 'Descubran la palabra letra por letra',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirCupo(chat, 'grupo')
    const { palabra, pista } = await escoger(chat)
    const secreta = sinTildes(palabra)
    const juego = { palabra, letras: new Set(), fallos: 0 }
    const datos = () => ({ pista, palabra: palabra.toUpperCase(), quedan: ERRORES - juego.fallos })
    const imagen = async (clave, variables) => ({
      image: await dibujar(juego), mimetype: 'image/png', caption: frase(`juegos.${clave}`, { ...datos(), ...variables })
    })
    const cerrar = clave => { juego.final = true; return imagen(clave) }

    const partida = abrirPartida(chat, 'grupo', {
      segundos: MINUTOS * 60,
      sueltas: t => /^[a-zñ]$/.test(sinTildes(t)) || sinTildes(t) === secreta,
      rendir: () => cerrar('ahorcadoFin'),
      alVencer: async () => sock.sendMessage(chat, await cerrar('ahorcadoFin')),
      async alResponder(r) {
        const t = sinTildes(r.texto)
        if (!/^[a-zñ]+$/.test(t) || (t.length > 1 && t.length !== secreta.length)) return // un comentario
        if (juego.letras.has(t)) return r.reaccionar('repetido')
        const bien = t.length > 1 ? t === secreta : secreta.includes(t)
        if (!bien) juego.fallos++
        if (t === secreta) for (const l of secreta) juego.letras.add(l)
        else juego.letras.add(t)
        consola.resultado(bien ? 'exito' : 'datos', 'juegos/ahorcado', `${r.usuario}: ${t}, quedan ${ERRORES - juego.fallos}`)

        const gano = [...secreta].every(l => juego.letras.has(l))
        if (gano || juego.fallos >= ERRORES) partida.terminar()
        await r.reaccionar(bien ? 'exito' : 'error')
        if (gano) return r.responder(await imagen('ahorcadoGano', { usuario: r.usuario, premio: await premiar(r, 'ahorcado') }))
        if (juego.fallos >= ERRORES) return r.responder(await cerrar('ahorcadoPerdio'))
        partida.escuchar(await r.responder(await imagen('ahorcadoSigue')))
        partida.renovar()
      }
    })
    try {
      partida.escuchar(await responder(await imagen('ahorcado'), `ahorcado, es ${palabra}`))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
