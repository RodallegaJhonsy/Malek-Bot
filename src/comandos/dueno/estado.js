import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import os from 'node:os'
import { promisify } from 'node:util'
import { control } from '../../nucleo/control.js'
import { escribirDuracion } from '../../utilidades/fechas.js'
import { usoDeIA } from '../../utilidades/ia.js'

const mb = b => `${Math.round(b / 1024 / 1024)} MB`

// En Termux con "termux-api" se lee completa; si no, Android la deja ver en /sys (a veces no)
async function bateria() {
  try {
    const { stdout } = await promisify(execFile)('termux-battery-status', { timeout: 6000 })
    const b = JSON.parse(stdout)
    return { porcentaje: b.percentage, cargando: /CHARGING|FULL/.test(b.status ?? ''), temperatura: b.temperature }
  } catch {}
  try {
    const carpeta = '/sys/class/power_supply/battery/'
    const porcentaje = Number(await readFile(`${carpeta}capacity`, 'utf8'))
    const estado = await readFile(`${carpeta}status`, 'utf8').catch(() => '')
    return Number.isFinite(porcentaje) ? { porcentaje, cargando: /Charging|Full/.test(estado) } : undefined
  } catch { return undefined }
}

export default {
  nombre: 'estado',
  alias: ['status', 'sistema'],
  emoji: '📊',
  descripcion: 'Memoria, batería, tiempo encendido y uso de la IA',
  permiso: 'dueno',

  async ejecutar({ sock, frase, responder }) {
    const memoria = process.memoryUsage()
    const b = await bateria()
    const ia = usoDeIA()
    const grupos = Object.keys(await sock.groupFetchAllParticipating().catch(() => ({}))).length
    const { apagados, bloqueados } = control()
    await responder(frase('control.estado', {
      ram: mb(memoria.rss), heap: mb(memoria.heapUsed),
      libre: mb(os.freemem()), total: mb(os.totalmem()),
      bateria: b ? frase('control.bateria', { porcentaje: b.porcentaje, icono: b.cargando ? '⚡' : b.porcentaje <= 20 ? '🪫' : '🔋', temperatura: b.temperatura ? ` · 🌡️ ${Math.round(b.temperatura)} °C` : '' }) : frase('control.sinBateria'),
      encendido: escribirDuracion(process.uptime() * 1000), telefono: escribirDuracion(os.uptime() * 1000),
      consultas: ia.consultas, limite: ia.limite,
      grupos, apagados: apagados.length, bloqueados: bloqueados.length,
      node: process.version
    }))
  }
}
