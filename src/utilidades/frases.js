import { readFileSync } from 'node:fs'
import { rutas } from './rutas.js'

let frases = {}

// Convierte letras y números normales en negrita decorativa: Hola -> 𝐇𝐨𝐥𝐚
const negrita = t =>
  t.normalize('NFD').replace(/[A-Za-z0-9]/g, l => {
    const inicio = l <= '9' ? 0x1d7ce - 48 : l <= 'Z' ? 0x1d400 - 65 : 0x1d41a - 97
    return String.fromCodePoint(inicio + l.charCodeAt(0))
  })
const formatos = { negrita, titulo: t => negrita(t.toUpperCase()) }

// WhatsApp muestra "Leer más" cuando un mensaje es muy largo: estos caracteres no se ven
const fijas = { leermas: '\u200e'.repeat(4001) }

export const categorias = () => Object.keys(frases.categorias ?? {})

// Busca tarjetas mal escritas para avisar antes de que fallen en un grupo
function revisarTarjetas(nodo, ruta, tipos) {
  if (!nodo || typeof nodo !== 'object' || Array.isArray(nodo)) return
  if ('tipo' in nodo) {
    if (!Object.hasOwn(tipos, nodo.tipo)) throw new Error(`"${ruta}" usa el tipo "${nodo.tipo}", que no está en "tarjetas.tipos"`)
    if (!('texto' in nodo)) throw new Error(`a "${ruta}" le falta "texto"`)
    return
  }
  for (const [k, v] of Object.entries(nodo)) revisarTarjetas(v, ruta ? `${ruta}.${k}` : k, tipos)
}

export function cargarFrases() {
  const nuevas = JSON.parse(readFileSync(rutas.mensajes, 'utf8'))
  for (const grupo of ['reacciones', 'tarjetas', 'avisos', 'menu']) {
    if (!nuevas[grupo] || typeof nuevas[grupo] !== 'object') throw new Error(`falta la sección "${grupo}"`)
  }
  const { diseno, tipos } = nuevas.tarjetas
  if (typeof diseno?.linea !== 'string' || !tipos?.info) throw new Error('"tarjetas" necesita "diseno.linea" y el tipo "info"')
  revisarTarjetas(nuevas, '', tipos)
  frases = nuevas
}

const unir = v => (Array.isArray(v) ? v.join('\n') : typeof v === 'string' ? v : '')

function rellenar(texto, variables) {
  const todas = { ...fijas, ...variables }
  return texto.replace(/\{(\w+)(?::(\w+))?\}/g, (original, k, formato) => {
    if (!Object.hasOwn(todas, k) || (formato && !Object.hasOwn(formatos, formato))) return original
    const valor = String(todas[k])
    return formato ? formatos[formato](valor) : valor
  })
}

// Pone un texto dentro del diseño de "tarjetas". Tipos: info, exito, error, permiso, aviso (o los que agregues)
export function tarjeta(tipo, titulo, texto) {
  const { diseno, tipos } = frases.tarjetas
  const { linea: lineaPropia, ...estilo } = Object.hasOwn(tipos, tipo) ? tipos[tipo] : tipos.info
  const datos = { ...estilo, lineaPropia, titulo }
  const lineas = unir(texto).split('\n').map(l => (l.trim() ? rellenar(datos.lineaPropia ?? diseno.linea, { ...datos, linea: l }) : ''))
  return [rellenar(unir(diseno.arriba), datos), ...lineas, rellenar(unir(diseno.abajo), datos)].join('\n')
}

// frase('avisos.error', { comando: 'ping' }) busca el texto en mensajes.json y rellena las {llaves}.
// Si el mensaje tiene "tipo", sale en una tarjeta. "extra" agrega una línea al final de la tarjeta.
export function frase(ruta, variables = {}, extra = '') {
  const valor = ruta.split('.').reduce((o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined), frases)
  if (!valor || Array.isArray(valor) || typeof valor !== 'object') return rellenar(unir(valor), variables).trimEnd()
  if (!valor.tipo) return ''
  const texto = rellenar(unir(valor.texto), variables).replace(/\s+$/, '') // una línea vacía al final, como un {premio} sin premio, sobra
  return tarjeta(valor.tipo, rellenar(valor.titulo ?? '', variables), extra ? `${texto}\n${extra}` : texto)
}
