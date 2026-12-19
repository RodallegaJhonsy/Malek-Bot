import { abrirPartida, azar, crearMarcador, elegir, exigirLibre, leerContenido, mezclar, sinRepetir } from '../../nucleo/juegos.js'
import * as consola from '../../utilidades/consola.js'
import { sinTildes } from '../../utilidades/textos.js'

const RONDAS = 5
const SEGUNDOS = 10
const DESCANSO = 3
const entre = (a, b) => a + azar(b - a + 1)
const CONTAR = ['🐶', '🍕', '⚽', '🌵', '🦆', '🍓', '🚗', '👻']

// Preguntas que el bot inventa en el momento
const INVENTADAS = [
  () => { const a = entre(11, 60), b = entre(6, 39); return [`${a} + ${b}`, a + b] },
  () => { const a = entre(30, 90), b = entre(6, 29); return [`${a} − ${b}`, a - b] },
  () => { const a = entre(3, 9), b = entre(4, 12); return [`${a} × ${b}`, a * b] },
  () => { const a = entre(12, 49); return [`¿Cuál es el doble de ${a}?`, a * 2] },
  () => { const a = entre(11, 49); return [`¿Cuál es la mitad de ${a * 2}?`, a] },
  () => { const a = entre(1, 20), p = entre(2, 9); return [`¿Qué sigue?  ${a}, ${a + p}, ${a + p * 2}, ${a + p * 3}…`, a + p * 4] },
  () => { const n = new Set(); while (n.size < 4) n.add(entre(100, 999)); return [`¿Cuál es el mayor?  ${[...n].join('  ·  ')}`, Math.max(...n)] },
  () => {
    const [este, otro] = mezclar(CONTAR)
    const n = entre(4, 9)
    return [`¿Cuántos ${este} hay?\n${mezclar([...Array(n).fill(este), ...Array(entre(4, 8)).fill(otro)]).join('')}`, n]
  }
]

async function preguntaNueva(chat, { preguntas, contrarios }, secretas) {
  const tipo = azar(10)
  if (tipo < 4) {
    const p = await sinRepetir(chat, 'rapidez', preguntas, x => x.pregunta)
    return [p.pregunta, p.respuestas]
  }
  if (tipo < 6) {
    const c = await sinRepetir(chat, 'contrarios', contrarios, x => x.palabra)
    return [`¿Qué es lo contrario de "${c.palabra}"?`, c.respuestas]
  }
  if (tipo === 6) {
    const p = elegir(secretas)
    return [`Escribe al revés:  ${p.toUpperCase()}`, [[...p].reverse().join('')]]
  }
  const [pregunta, respuesta] = elegir(INVENTADAS)()
  return [pregunta, [String(respuesta)]]
}

export default {
  nombre: 'rapidez',
  alias: ['reflejos', 'rapido'],
  emoji: '⚡',
  descripcion: '5 preguntas sencillas: gana el más veloz',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirLibre(chat)
    const banco = await leerContenido('rapidez')
    const secretas = (await leerContenido('palabras')).secretas.split(' ')
    const marcador = crearMarcador()
    let ronda = 0
    let respuestas = null // null: entre una pregunta y otra
    const limpiar = t => sinTildes(t).replace(/[^\p{L}\p{N} ]/gu, '').trim()
    const acierta = t => respuestas?.some(x => sinTildes(x) === limpiar(t))

    const partida = abrirPartida(chat, 'rapido', {
      segundos: RONDAS * (SEGUNDOS + DESCANSO) + 60,
      sueltas: acierta,
      alVencer: () => {},
      async alResponder(r) {
        if (!respuestas) return
        if (!acierta(r.texto)) return r.reaccionar('error')
        respuestas = null
        marcador.sumar(r)
        consola.resultado('exito', 'juegos/rapidez', `${r.usuario} ganó la ronda ${ronda}`)
        await r.reaccionar('exito')
        partida.despues(DESCANSO, seguir)
      }
    })
    const enviar = async contenido => partida.escuchar(await sock.sendMessage(chat, contenido))

    async function seguir() {
      if (ronda === RONDAS) {
        partida.terminar()
        const podio = marcador.podio()
        const lider = marcador.lider()
        const clave = !podio ? 'rapidezNadie' : lider ? 'rapidezGano' : 'rapidezEmpate'
        return sock.sendMessage(chat, { text: frase(`juegos.${clave}`, { usuario: lider, podio }) })
      }
      const [pregunta, correctas] = await preguntaNueva(chat, banco, secretas)
      const actual = ++ronda
      await enviar({ text: frase('juegos.rapidezPregunta', { pregunta, ronda, rondas: RONDAS, segundos: SEGUNDOS }) })
      respuestas = correctas
      partida.despues(SEGUNDOS + 1, async () => {
        if (ronda !== actual || !respuestas) return
        respuestas = null
        await enviar({ text: frase('juegos.rapidezTiempo', { respuesta: correctas[0] }) })
        partida.despues(DESCANSO, seguir)
      })
    }
    try {
      await responder(frase('juegos.rapidez', { rondas: RONDAS, segundos: SEGUNDOS, descanso: DESCANSO }))
      partida.renovar()
      partida.despues(DESCANSO, seguir)
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
