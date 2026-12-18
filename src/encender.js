// Enciende el bot en el PC (npm start) y lo vuelve a encender si se cae o pide reiniciarse.
// En Termux este trabajo lo hace bot.sh.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { REINICIAR, REQUIERE_ATENCION } from './nucleo/conexion.js'

const bot = fileURLToPath(new URL('./index.js', import.meta.url))
let hijo
let cerrando = false
let espera = 3

function encender() {
  const inicio = Date.now()
  hijo = spawn(process.execPath, [bot], { stdio: 'inherit' })
  hijo.on('exit', codigo => {
    hijo = undefined
    if (cerrando || codigo === 0 || codigo === REQUIERE_ATENCION) process.exit(codigo ?? 0)
    if (Date.now() - inicio > 120_000) espera = 3
    const segundos = codigo === REINICIAR ? 1 : espera
    if (codigo !== REINICIAR) {
      console.log(`\nEl bot se cayó (código ${codigo}). Vuelve en ${segundos} s. Ctrl+C para cancelar.`)
      espera = Math.min(espera * 2, 120)
    }
    setTimeout(encender, segundos * 1000)
  })
}

// Con Ctrl+C la terminal también avisa al bot: hay que esperar a que guarde la sesión y cierre
for (const senal of ['SIGINT', 'SIGTERM']) {
  process.on(senal, () => {
    cerrando = true
    if (!hijo) process.exit(0)
    if (senal === 'SIGTERM') hijo.kill(senal)
  })
}
encender()
