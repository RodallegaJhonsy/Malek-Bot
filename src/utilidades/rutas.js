import { fileURLToPath } from 'node:url'

export const raiz = fileURLToPath(new URL('../../', import.meta.url))
export const rutas = {
  env: `${raiz}.env`,
  sesion: `${raiz}sesion`,
  comandos: `${raiz}src/comandos`,
  ajustes: `${raiz}configuracion/ajustes.json`,
  contenido: `${raiz}contenido`,
  stickersDeJuego: `${raiz}recursos/juegos`,
  dibujos: `${raiz}recursos/dibujos.zip`,
  mapa: `${raiz}recursos/mapa.json`,
  economia: `${raiz}configuracion/economia.json`,
  fuente: `${raiz}recursos/LilitaOne.ttf`,
  mensajes: `${raiz}configuracion/mensajes.json`,
  motor: [`${raiz}src/nucleo`, `${raiz}src/utilidades`, `${raiz}src/index.js`],
  revisar: `${raiz}herramientas/revisar.js`,
  plantillaComando: `${raiz}plantillas/comando.js`
}
