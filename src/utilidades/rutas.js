import { fileURLToPath } from 'node:url'

export const raiz = fileURLToPath(new URL('../../', import.meta.url))
export const rutas = {
  env: `${raiz}.env`,
  sesion: `${raiz}sesion`,
  comandos: `${raiz}src/comandos`,
  ajustes: `${raiz}configuracion/ajustes.json`,
  mensajes: `${raiz}configuracion/mensajes.json`,
  plantillaComando: `${raiz}plantillas/comando.js`
}
