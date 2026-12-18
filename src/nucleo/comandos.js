import { readdir, stat } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { rutas } from '../utilidades/rutas.js'

const permisos = ['todos', 'admin', 'dueno']
let lista = []
let indice = new Map()
const memoria = new Map() // archivo -> { version, comando }

export const comandos = {
  lista: () => lista,
  buscar: nombre => indice.get(String(nombre).toLowerCase())
}

function validar(c, archivo) {
  if (!c || typeof c !== 'object') throw new Error('falta "export default { ... }"')
  if (typeof c.nombre !== 'string' || !c.nombre || /\s/.test(c.nombre)) throw new Error('"nombre" debe ser una sola palabra')
  if (typeof c.ejecutar !== 'function') throw new Error('falta la función "ejecutar"')
  if (!permisos.includes(c.permiso ?? 'todos')) throw new Error(`"permiso" debe ser: ${permisos.join(', ')}`)
  if (c.alias !== undefined && !(Array.isArray(c.alias) && c.alias.every(a => typeof a === 'string'))) {
    throw new Error('"alias" debe ser una lista: [\'uno\', \'dos\']')
  }
  return {
    emoji: '🔹', descripcion: '', uso: '', permiso: 'todos', soloGrupo: false, botAdmin: false, minimoDatos: 0,
    ...c,
    nombre: c.nombre.toLowerCase(),
    alias: (c.alias ?? []).map(a => a.toLowerCase()),
    categoria: basename(dirname(archivo)) // la carpeta es la categoría del menú
  }
}

// Lee todas las carpetas de src/comandos. Un archivo con errores no tumba a los demás.
export async function cargarComandos() {
  const errores = []
  const nuevaLista = []
  const nuevoIndice = new Map()
  const entradas = await readdir(rutas.comandos, { recursive: true, withFileTypes: true })
  const archivos = entradas
    .filter(e => e.isFile() && e.name.endsWith('.js'))
    .map(e => join(e.parentPath ?? e.path, e.name))
    .sort()

  for (const archivo of archivos) {
    const corto = relative(rutas.comandos, archivo)
    try {
      if (dirname(corto) === '.') throw new Error('debe estar dentro de una carpeta (la categoría)')
      const { mtimeMs, size } = await stat(archivo)
      const version = `${mtimeMs}-${size}`
      let comando = memoria.get(archivo)?.comando
      if (memoria.get(archivo)?.version !== version) {
        try {
          const modulo = await import(`${pathToFileURL(archivo)}?v=${version}`)
          comando = validar(modulo.default, archivo)
          memoria.set(archivo, { version, comando })
        } catch (e) {
          const falta = e.code === 'ERR_MODULE_NOT_FOUND' && /package '([^']+)'/.exec(e.message)?.[1]
          errores.push(`${corto}: ${falta ? `falta instalar ${falta}. Apaga el bot y ejecuta: npm install` : e.message}`)
          if (!comando) continue // si había una versión buena, se sigue usando
        }
      }
      const nombres = [comando.nombre, ...comando.alias]
      const repetido = nombres.find(n => nuevoIndice.has(n))
      if (repetido) throw new Error(`"${repetido}" ya lo usa el comando "${nuevoIndice.get(repetido).nombre}"`)
      for (const n of nombres) nuevoIndice.set(n, comando)
      nuevaLista.push(comando)
    } catch (e) {
      errores.push(`${corto}: ${e.message}`)
    }
  }
  for (const archivo of memoria.keys()) if (!archivos.includes(archivo)) memoria.delete(archivo)
  lista = nuevaLista
  indice = nuevoIndice
  return errores
}
