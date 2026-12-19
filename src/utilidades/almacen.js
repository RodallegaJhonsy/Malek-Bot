import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs'
import { rename, writeFile } from 'node:fs/promises'
import * as consola from './consola.js'
import { raiz } from './rutas.js'

const carpeta = `${raiz}datos`

// Guarda un objeto en datos/<nombre>.json. Uso:
//   const almacen = abrirAlmacen('recordatorios', { lista: [] })
//   almacen.datos.lista.push(...)
//   await almacen.guardar()
export function abrirAlmacen(nombre, inicial) {
  mkdirSync(carpeta, { recursive: true })
  const archivo = `${carpeta}/${nombre}.json`
  let datos = inicial
  if (existsSync(archivo)) {
    try {
      datos = { ...inicial, ...JSON.parse(readFileSync(archivo, 'utf8')) }
    } catch (e) {
      const copia = `${archivo}.danado-${Date.now()}`
      renameSync(archivo, copia)
      consola.error(`datos/${nombre}.json estaba dañado. Guardé una copia y empiezo de cero: ${e.message}`)
    }
  }
  // Se escribe en otro archivo y luego se cambia: si el teléfono se apaga a la mitad, no se pierde lo anterior
  let fila = Promise.resolve()
  const guardar = () => {
    const trabajo = fila.then(async () => {
      await writeFile(`${archivo}.nuevo`, JSON.stringify(datos, null, 2))
      await rename(`${archivo}.nuevo`, archivo)
    })
    fila = trabajo.catch(() => {})
    return trabajo
  }
  return { datos, guardar }
}
