import { existsSync, readFileSync } from 'node:fs'
import { rutas } from './rutas.js'

if (existsSync(rutas.env)) process.loadEnvFile(rutas.env)
const digitos = t => (t ?? '').replace(/\D/g, '')

// Datos privados: vienen de .env y solo se leen al encender
export const privado = {
  duenos: (process.env.DUENOS ?? '').split(',').map(digitos).filter(Boolean),
  numeroBot: digitos(process.env.NUMERO_BOT),
  claveGemini: (process.env.GEMINI_API_KEY ?? '').trim()
}

const tipos = {
  nombreBot: v => typeof v === 'string' && v !== '',
  prefijo: v => typeof v === 'string' && v !== '' && !/\s/.test(v),
  soloEnGrupos: v => typeof v === 'boolean',
  reaccionar: v => typeof v === 'boolean',
  segundosEntreComandos: v => typeof v === 'number' && v >= 0,
  segundosMaximosPorComando: v => typeof v === 'number' && v > 0,
  mostrarEnTerminal: v => ['todos', 'grupos', 'comandos'].includes(v)
}

// Si faltan en ajustes.json se usan estos valores
const opcionales = {
  otrosPrefijos: [['.', '#', '$'], v => Array.isArray(v) && v.every(tipos.prefijo)],
  zonaHoraria: ['America/Bogota', v => { try { return !!new Intl.DateTimeFormat('es', { timeZone: v }) && typeof v === 'string' } catch { return false } }],
  modeloIA: ['gemini-3.1-flash-lite', v => typeof v === 'string' && v !== ''],
  consultasIaPorDia: [100, v => Number.isInteger(v) && v >= 0],
  telefonoCompletoEnPerfil: [false, v => typeof v === 'boolean']
}

// Este objeto siempre es el mismo; al recargar cambian sus valores
export const ajustes = {}

export function cargarAjustes() {
  const nuevos = JSON.parse(readFileSync(rutas.ajustes, 'utf8'))
  for (const [clave, valido] of Object.entries(tipos)) {
    if (!valido(nuevos[clave])) throw new Error(`"${clave}" falta o tiene un valor que no sirve`)
  }
  for (const [clave, [normal, valido]] of Object.entries(opcionales)) {
    nuevos[clave] ??= normal
    if (!valido(nuevos[clave])) throw new Error(`"${clave}" tiene un valor que no sirve`)
  }
  Object.assign(ajustes, nuevos)
  process.env.TZ = ajustes.zonaHoraria // para que las horas sean las mismas en el PC, Termux o un servidor
}
