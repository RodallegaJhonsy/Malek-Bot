import { azar, elegir, leerContenido, mezclar, sinRepetir } from './juegos.js'
import { sinTildes } from '../utilidades/textos.js'

// Preguntas sencillas para !rapidez y !tormenta: unas están en contenido/rapidez.json y otras se inventan al momento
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

// Devuelve { pregunta, respuestas }
export async function retoNuevo(chat) {
  const { preguntas, contrarios } = await leerContenido('rapidez')
  const tipo = azar(10)
  if (tipo < 4) {
    const p = await sinRepetir(chat, 'rapidez', preguntas, x => x.pregunta)
    return p
  }
  if (tipo < 6) {
    const c = await sinRepetir(chat, 'contrarios', contrarios, x => x.palabra)
    return { pregunta: `¿Qué es lo contrario de "${c.palabra}"?`, respuestas: c.respuestas }
  }
  if (tipo === 6) {
    const p = elegir((await leerContenido('palabras')).secretas.split(' '))
    return { pregunta: `Escribe al revés:  ${p.toUpperCase()}`, respuestas: [[...p].reverse().join('')] }
  }
  const [pregunta, respuesta] = elegir(INVENTADAS)()
  return { pregunta, respuestas: [String(respuesta)] }
}

const limpiar = t => sinTildes(t).replace(/[^\p{L}\p{N} ]/gu, '').trim()
export const resuelve = (reto, texto) => !!reto && reto.respuestas.some(x => sinTildes(x) === limpiar(texto))
