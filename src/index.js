import { createRequire } from 'node:module'
import { cargarComandos, comandos } from './nucleo/comandos.js'
import { conectar, REQUIERE_ATENCION } from './nucleo/conexion.js'
import { crearManejador } from './nucleo/manejador.js'
import { vigilarCambios } from './nucleo/recarga.js'
import { cuidarBitacora } from './utilidades/bitacora.js'
import { ajustes, cargarAjustes, privado } from './utilidades/ajustes.js'
import * as consola from './utilidades/consola.js'
import { cargarFrases } from './utilidades/frases.js'

process.on('uncaughtException', e => {
  consola.error('Error grave, el bot se reinicia', e)
  process.exit(1)
})
process.on('unhandledRejection', e => consola.error('Error inesperado', e))

for (const [archivo, cargar] of [['ajustes.json', cargarAjustes], ['mensajes.json', cargarFrases]]) {
  try {
    cargar()
  } catch (e) {
    consola.error(`Corrige configuracion/${archivo}: ${e.message}`)
    process.exit(REQUIERE_ATENCION)
  }
}
const baileys = createRequire(import.meta.url)('baileys/package.json')
const errores = await cargarComandos()
const categorias = new Set(comandos.lista().map(c => c.categoria))
consola.portada(ajustes.nombreBot, [
  ['Comandos', `${comandos.lista().length} (${[...categorias].join(', ')})`],
  ['Prefijo', ajustes.prefijo],
  ['Dueños', privado.duenos.map(d => `·${d.slice(-4)}`).join(', ') || 'ninguno, revisa .env'],
  ['Responde', ajustes.soloEnGrupos ? 'en grupos (y al dueño en privado)' : 'en grupos y privados'],
  ['Muestra', ajustes.mostrarEnTerminal],
  ['Sistema', `Node ${process.versions.node} · Baileys ${baileys.version}`]
])
for (const e of errores) consola.error(`Comando con error: ${e}`)

const vincular = process.argv.includes('--vincular')
const { reiniciar } = await conectar({ vincular, crearManejador })
if (!vincular) {
  cuidarBitacora()
  consola.resumirCada(60)
  await vigilarCambios(reiniciar)
}
