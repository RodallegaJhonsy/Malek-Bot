import { readFileSync } from 'node:fs'
import { rutas } from './rutas.js'

let frases = {}

export function cargarFrases() {
  const nuevas = JSON.parse(readFileSync(rutas.mensajes, 'utf8'))
  for (const grupo of ['reacciones', 'avisos', 'menu']) {
    if (!nuevas[grupo] || typeof nuevas[grupo] !== 'object') throw new Error(`falta la sección "${grupo}"`)
  }
  frases = nuevas
}

// frase('avisos.error', { comando: 'ping' }) busca el texto en mensajes.json y rellena las {llaves}
export function frase(ruta, variables = {}) {
  const valor = ruta.split('.').reduce((o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined), frases)
  const texto = Array.isArray(valor) ? valor.join('\n') : typeof valor === 'string' ? valor : ''
  return texto.replace(/\{(\w+)\}/g, (original, k) => (Object.hasOwn(variables, k) ? String(variables[k]) : original))
}
