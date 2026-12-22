import { abrirPartida, azar, exigirLibre, leerContenido, mezclar, sinRepetir } from '../../nucleo/juegos.js'
import { premiar } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { kilometros } from '../../utilidades/mapa.js'
import { leerNumero, numeroBonito } from '../../utilidades/textos.js'

const SEGUNDOS = 30
const MEDALLAS = ['🥇', '🥈', '🥉', '▫️', '▫️']
const SOLO_NUMERO = /^\s*\d[\d.,' ]*(\s*(mil|mill[oó]n(es)?))?\s*$/i

// Una de cada cinco es una distancia entre dos ciudades: hay más de mil parejas
async function escogerPregunta(chat) {
  if (azar(5)) return sinRepetir(chat, 'estimacion', await leerContenido('estimaciones'), p => p.pregunta)
  const ciudades = (await leerContenido('lugares')).filter(l => l.nivel === 'facil' && !l.zona)
  const a = await sinRepetir(chat, 'distancia', ciudades, l => l.lugar)
  const b = mezclar(ciudades).find(c => kilometros(a, c) > 400)
  return {
    pregunta: `✈️ ¿Cuántos kilómetros hay en línea recta entre estos dos lugares? ${a.lugar} ↔ ${b.lugar}`,
    respuesta: Math.round(kilometros(a, b) / 10) * 10,
    unidad: 'kilómetros',
    dato: 'Aproximadamente'
  }
}

export default {
  nombre: 'estimacion',
  alias: ['cuanto', 'calcula'],
  emoji: '🎯',
  descripcion: 'Calcula la cifra: gana quien más se acerque',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirLibre(chat)
    const p = await escogerPregunta(chat)
    const esAno = p.unidad === 'año'
    const cifra = n => (esAno ? String(n) : numeroBonito(n))
    const respuesta = esAno ? cifra(p.respuesta) : `${cifra(p.respuesta)} ${p.unidad}`
    const intentos = new Map()

    const partida = abrirPartida(chat, 'rapido', {
      segundos: SEGUNDOS + 1,
      sueltas: t => SOLO_NUMERO.test(t),
      async alResponder(r) {
        let n = leerNumero(r.texto)
        if (n === undefined || intentos.has(r.autor)) return
        // "150 millones" y "150" son lo mismo si la pregunta ya habla de millones
        if (p.unidad.startsWith('millones') && n >= 1e6) n /= 1e6
        intentos.set(r.autor, { usuario: r.usuario, ids: r.ids, n, lejos: Math.abs(n - p.respuesta) })
        await r.reaccionar('anotado')
      },
      async alVencer() {
        const orden = [...intentos.values()].sort((a, b) => a.lejos - b.lejos)
        if (!orden.length) return sock.sendMessage(chat, { text: frase('juegos.tiempo', { respuesta }, p.dato) })
        consola.resultado('exito', 'juegos', `${orden[0].usuario} fue quien más se acercó`)
        const puestos = orden.slice(0, MEDALLAS.length).map((x, i) => `${MEDALLAS[i]} ${x.usuario}: *${cifra(x.n)}*`).join('\n')
        const clave = orden[0].lejos === 0 ? 'estimacionExacta' : 'estimacionGano'
        await sock.sendMessage(chat, { text: frase(`juegos.${clave}`, { usuario: orden[0].usuario, respuesta, puestos, premio: orden.length >= 2 ? await premiar({ sock, chat, ...orden[0] }, 'estimacion') : frase('progreso.pocosJugadores', { minimo: 2 }) }, p.dato) })
      }
    })
    try {
      partida.escuchar(await responder(frase('juegos.estimacion', { pregunta: p.pregunta, segundos: SEGUNDOS }), `estimación, son ${respuesta}`))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
