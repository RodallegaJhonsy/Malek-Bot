const C = {
  reset: '\x1b[0m', gris: '\x1b[90m', negrita: '\x1b[1m', rojo: '\x1b[31m',
  verde: '\x1b[32m', amarillo: '\x1b[33m', cian: '\x1b[36m'
}
const coloresNombre = ['\x1b[36m', '\x1b[35m', '\x1b[34m', '\x1b[33m', '\x1b[32m', '\x1b[96m', '\x1b[95m', '\x1b[94m']
const pintar = (color, texto) => `${color}${texto}${C.reset}`
const hora = () => new Date().toTimeString().slice(0, 8)

// Los mensajes los escriben otras personas: se quitan los caracteres que podrían alterar la terminal
export const limpiar = (t, max = 300) => {
  const s = String(t ?? '').replace(/\r?\n/g, ' ⏎ ').replace(/(?!\u200d)[\p{Cc}\p{Cf}]/gu, '')
  const letras = [...s]
  return letras.length > max ? `${letras.slice(0, max).join('')}…` : s
}

// 450 ms · 2.3 s · 1 min 5 s
export const duracion = ms => {
  if (ms < 1000) return `${Math.round(ms)} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  const s = Math.round(ms / 1000)
  return s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`
}

export const contador = { mensajes: 0, comandos: 0, fallos: 0 }

let chatActual = null
let diaActual = null

function separadorDeDia() {
  const dia = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
  if (dia === diaActual) return
  diaActual = dia
  chatActual = null
  console.log(`\n${pintar(C.gris, `──────── ${dia} ────────`)}`)
}

export function portada(nombre, resumen) {
  console.log(`\n${pintar(C.verde, '╭──────────────────────────────')}`)
  console.log(`${pintar(C.verde, '│')} 🤖 ${pintar(C.negrita, limpiar(nombre))}`)
  for (const [clave, valor] of resumen) {
    console.log(`${pintar(C.verde, '│')} ${pintar(C.gris, clave.padEnd(9))} ${limpiar(valor)}`)
  }
  console.log(pintar(C.verde, '╰──────────────────────────────'))
}

const roles = { dueno: '👑 ', admin: '⭐ ', nadie: '' }

function tituloDeChat({ idChat, chat, esGrupo, personas }) {
  separadorDeDia()
  if (chatActual === idChat) return
  chatActual = idChat
  const detalle = personas ? pintar(C.gris, ` · ${personas} personas`) : ''
  console.log(`\n${esGrupo ? '👥' : '💬'} ${pintar(C.negrita, limpiar(chat, 40))}${detalle}`)
}

// Los mensajes seguidos del mismo chat van bajo un solo título.
// Del número solo se muestran las 4 últimas cifras: sirven para distinguir a dos personas con el mismo nombre.
export function mensaje({ autor, numero, rol, texto, citado, esComando, ...chat }) {
  contador.mensajes++
  tituloDeChat(chat)
  const suma = [...autor].reduce((s, l) => s + l.codePointAt(0), 0)
  const nombre = pintar(coloresNombre[suma % coloresNombre.length], limpiar(autor, 20))
  const cifras = numero ? pintar(C.gris, ` ·${numero.slice(-4)}`) : ''
  console.log(`${pintar(C.gris, hora())} ${roles[rol]}${nombre}${cifras}: ${esComando ? pintar(C.negrita, limpiar(texto)) : limpiar(texto)}`)
  if (citado) console.log(pintar(C.gris, `         ↪ responde a: ${limpiar(citado, 60)}`))
}

export function eventoDeGrupo({ texto, ...chat }) {
  tituloDeChat(chat)
  console.log(`${pintar(C.gris, hora())} ${pintar(C.amarillo, limpiar(texto))}`)
}

const estados = {
  exito: [C.verde, '✔'],
  error: [C.rojo, '✖'],
  sinPermiso: [C.amarillo, '⊘'],
  datos: [C.amarillo, '✍'],
  noExiste: [C.amarillo, '?'],
  espera: [C.amarillo, '🐢']
}

// Línea que va debajo del comando: ✔ general/menu · 320 ms · respondió: "..."
export function resultado(estado, comando, ...detalles) {
  contador.comandos++
  if (estado === 'error') contador.fallos++
  const [color, signo] = estados[estado]
  const extra = detalles.filter(Boolean).map(d => ` · ${limpiar(d, 90)}`).join('')
  console.log(`         ${pintar(color, `${signo} ${limpiar(comando, 40)}`)}${pintar(C.gris, extra)}`)
}

const sistema = (color, signo, texto) => {
  separadorDeDia()
  chatActual = null
  console.log(`${pintar(C.gris, hora())} ${pintar(color, `${signo} ${texto}`)}`)
}
export const info = t => sistema(C.cian, '•', t)
export const bien = t => sistema(C.verde, '✔', t)
export const aviso = t => sistema(C.amarillo, '!', t)
export const error = (t, e) => {
  sistema(C.rojo, '✖', t)
  if (e) console.log(pintar(C.gris, e instanceof Error ? e.stack : String(e)))
}

// Cada cierto tiempo, si hubo movimiento, muestra cómo va el bot
export function resumirCada(minutos) {
  let anterior = 0
  setInterval(() => {
    if (contador.mensajes === anterior) return
    anterior = contador.mensajes
    const ram = Math.round(process.memoryUsage().rss / 1024 / 1024)
    info(`Resumen: encendido ${duracion(process.uptime() * 1000)} · ${contador.mensajes} mensajes · ${contador.comandos} comandos (${contador.fallos} con error) · ${ram} MB`)
  }, minutos * 60_000)
}
