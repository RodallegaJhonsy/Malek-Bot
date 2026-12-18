import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { ajustes, cargarAjustes } from '../utilidades/ajustes.js'
import * as consola from '../utilidades/consola.js'
import { cargarFrases } from '../utilidades/frases.js'
import { rutas } from '../utilidades/rutas.js'
import { cargarComandos, comandos } from './comandos.js'

async function huella(ruta) {
  const s = await stat(ruta)
  if (!s.isDirectory()) return `${ruta}:${s.mtimeMs}:${s.size}`
  const hijos = (await readdir(ruta)).sort()
  return (await Promise.all(hijos.map(h => huella(join(ruta, h))))).join('|')
}

const vigilados = [
  {
    ruta: rutas.comandos,
    async cargar() {
      const antes = new Set(comandos.lista().map(c => c.nombre))
      const errores = await cargarComandos()
      const ahora = new Set(comandos.lista().map(c => c.nombre))
      const nuevos = [...ahora].filter(n => !antes.has(n))
      const quitados = [...antes].filter(n => !ahora.has(n))
      for (const e of errores) consola.error(`Comando con error: ${e}`)
      if (nuevos.length) consola.bien(`Comandos nuevos: ${nuevos.join(', ')}`)
      if (quitados.length) consola.info(`Comandos quitados: ${quitados.join(', ')}`)
      if (!errores.length && !nuevos.length && !quitados.length) consola.bien('Comandos actualizados')
    }
  },
  { ruta: rutas.mensajes, async cargar() { cargarFrases(); consola.bien('mensajes.json actualizado') } },
  { ruta: rutas.ajustes, async cargar() { cargarAjustes(); consola.bien(`ajustes.json actualizado (prefijo ${ajustes.prefijo})`) } }
]

// Revisa cada pocos segundos si cambió algo y lo carga sin apagar el bot
export async function vigilarCambios(cadaMs = 4000) {
  for (const v of vigilados) v.huella = await huella(v.ruta)
  let ocupado = false
  setInterval(async () => {
    if (ocupado) return
    ocupado = true
    for (const v of vigilados) {
      try {
        const actual = await huella(v.ruta)
        if (actual === v.huella) continue
        v.huella = actual
        await v.cargar()
      } catch (e) {
        // Durante un git pull un archivo puede faltar un instante: se reintenta en la siguiente vuelta
        if (e.code !== 'ENOENT') consola.error(`No se aplicó el cambio en ${v.ruta}: ${e.message}`)
      }
    }
    ocupado = false
  }, cadaMs)
}
