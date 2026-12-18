import { existsSync, readFileSync } from 'node:fs'
import { rutas } from './rutas.js'

if (existsSync(rutas.env)) process.loadEnvFile(rutas.env)
const digitos = t => (t ?? '').replace(/\D/g, '')

// Datos privados: vienen de .env y solo se leen al encender
export const privado = {
  duenos: (process.env.DUENOS ?? '').split(',').map(digitos).filter(Boolean),
  numeroBot: digitos(process.env.NUMERO_BOT)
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

// Este objeto siempre es el mismo; al recargar cambian sus valores
export const ajustes = {}

export function cargarAjustes() {
  const nuevos = JSON.parse(readFileSync(rutas.ajustes, 'utf8'))
  for (const [clave, valido] of Object.entries(tipos)) {
    if (!valido(nuevos[clave])) throw new Error(`"${clave}" falta o tiene un valor que no sirve`)
  }
  Object.assign(ajustes, nuevos)
}
