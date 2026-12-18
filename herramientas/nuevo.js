// Crea un comando a partir de plantillas/comando.js
// Uso: npm run nuevo juegos dado
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { cargarComandos, comandos } from '../src/nucleo/comandos.js'
import { rutas } from '../src/utilidades/rutas.js'

const salirCon = texto => { console.error(texto); process.exit(1) }
const [categoria, nombre] = process.argv.slice(2).map(t => t.toLowerCase())
const valido = /^[a-z0-9ñ_-]+$/
if (!valido.test(categoria ?? '') || !valido.test(nombre ?? '')) {
  salirCon('Uso: npm run nuevo <categoria> <nombre>\nEjemplo: npm run nuevo juegos dado')
}
await cargarComandos()
if (comandos.buscar(nombre)) salirCon(`Ya existe un comando o alias "${nombre}".`)

const plantilla = await readFile(rutas.plantillaComando, 'utf8')
await mkdir(`${rutas.comandos}/${categoria}`, { recursive: true })
await writeFile(`${rutas.comandos}/${categoria}/${nombre}.js`, plantilla.replace('NOMBRE', nombre), { flag: 'wx' })
  .catch(e => salirCon(e.code === 'EEXIST' ? 'Ese archivo ya existe.' : e.message))
console.log(`Listo: src/comandos/${categoria}/${nombre}.js`)
