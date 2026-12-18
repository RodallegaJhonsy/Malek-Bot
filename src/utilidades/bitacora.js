import { copyFile, stat, truncate } from 'node:fs/promises'
import { raiz } from './rutas.js'

const LOG = `${raiz}logs/bot.log`
const MAXIMO = 5_000_000

// Evita que el registro crezca sin fin: al pasar de 5 MB guarda una copia y empieza de cero
async function recortar() {
  const s = await stat(LOG).catch(() => undefined)
  if (!s || s.size < MAXIMO) return
  await copyFile(LOG, `${LOG}.1`)
  await truncate(LOG)
}
export const cuidarBitacora = () => {
  const revisar = () => void recortar().catch(() => {})
  revisar()
  setInterval(revisar, 10 * 60_000)
}
