import { execFile } from 'node:child_process'
import { readdir, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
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

// Prueba el motor nuevo en un proceso aparte. Así un error de escritura no tumba el bot que está funcionando.
const probarMotor = () =>
  new Promise(listo => {
    execFile(process.execPath, [rutas.revisar, '--motor'], { timeout: 60_000 }, (e, _salida, errores) => {
      listo(e ? errores.trim() || e.message : '')
    })
  })

// Revisa cada pocos segundos si cambió algo.
// Comandos, textos y ajustes se cargan sin apagar el bot. Si cambió el motor, se prueba y el bot se reinicia:
// mezclar comandos nuevos con un motor viejo produce errores.
export async function vigilarCambios(reiniciar, cadaMs = 2000) {
  const leer = async () => ({
    motor: (await Promise.all(rutas.motor.map(huella))).join('|'),
    partes: await Promise.all(vigilados.map(v => huella(v.ruta)))
  })
  let aplicado = await leer()
  let anterior = JSON.stringify(aplicado)
  let ocupado = false

  async function revisar() {
    const actual = await leer()
    const texto = JSON.stringify(actual)
    // Esperar a que terminen de copiarse o guardarse todos los archivos
    if (texto !== anterior) { anterior = texto; return }
    if (texto === JSON.stringify(aplicado)) return
    const previo = aplicado
    aplicado = actual

    if (actual.motor !== previo.motor) {
      const problema = await probarMotor()
      if (!problema) {
        consola.info('Cambió el motor. Reinicio para usarlo...')
        return reiniciar()
      }
      consola.error('El motor nuevo tiene un error; sigo con el anterior hasta que lo corrijas', problema)
      motorPendiente = true
      return
    }
    if (motorPendiente) return consola.aviso('Cambio en espera: primero corrige el error del motor')
    for (const [i, v] of vigilados.entries()) {
      if (actual.partes[i] === previo.partes[i]) continue
      await v.cargar().catch(e => consola.error(`No se aplicó el cambio en ${basename(v.ruta)}: ${e.message}`))
    }
  }

  let motorPendiente = false
  setInterval(async () => {
    if (ocupado) return
    ocupado = true
    // Durante una copia o un git pull un archivo puede faltar un instante: se reintenta en la siguiente vuelta
    await revisar().catch(e => { if (e.code !== 'ENOENT') consola.error('No pude revisar los cambios', e) })
    ocupado = false
  }, cadaMs)
}
