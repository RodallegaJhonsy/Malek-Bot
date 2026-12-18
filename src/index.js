import { cargarComandos, comandos } from './nucleo/comandos.js'
import { conectar, REQUIERE_ATENCION } from './nucleo/conexion.js'
import { crearManejador } from './nucleo/manejador.js'
import { vigilarCambios } from './nucleo/recarga.js'
import { cuidarBitacora } from './utilidades/bitacora.js'
import { ajustes, cargarAjustes } from './utilidades/ajustes.js'
import * as consola from './utilidades/consola.js'
import { cargarFrases } from './utilidades/frases.js'

process.on('unhandledRejection', e => consola.error('Error inesperado', e))

for (const [archivo, cargar] of [['ajustes.json', cargarAjustes], ['mensajes.json', cargarFrases]]) {
  try {
    cargar()
  } catch (e) {
    consola.error(`Corrige configuracion/${archivo}: ${e.message}`)
    process.exit(REQUIERE_ATENCION)
  }
}
const errores = await cargarComandos()
const categorias = new Set(comandos.lista().map(c => c.categoria))
consola.portada(ajustes.nombreBot, [
  `Comandos: ${comandos.lista().length} en ${categorias.size} categorías`,
  `Prefijo:  ${ajustes.prefijo}`
])
for (const e of errores) consola.error(`Comando con error: ${e}`)

const vincular = process.argv.includes('--vincular')
if (!vincular) {
  cuidarBitacora()
  await vigilarCambios()
}
await conectar({ vincular, crearManejador })
