// Revisa la configuración y los comandos sin conectarse a WhatsApp. Uso: npm run revisar
import { cargarComandos, comandos } from '../src/nucleo/comandos.js'
import { cargarAjustes } from '../src/utilidades/ajustes.js'
import { cargarFrases } from '../src/utilidades/frases.js'

const errores = []
for (const [archivo, cargar] of [['ajustes.json', cargarAjustes], ['mensajes.json', cargarFrases]]) {
  try { cargar() } catch (e) { errores.push(`${archivo}: ${e.message}`) }
}
errores.push(...(await cargarComandos()))
for (const c of comandos.lista()) console.log(`✔ ${c.categoria}/${c.nombre}`)
for (const e of errores) console.error(`✖ ${e}`)
console.log(errores.length ? `\n${errores.length} por corregir.` : '\nTodo en orden.')
process.exitCode = errores.length ? 1 : 0
