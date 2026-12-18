const C = {
  reset: '\x1b[0m', gris: '\x1b[90m', negrita: '\x1b[1m', rojo: '\x1b[31m',
  verde: '\x1b[32m', amarillo: '\x1b[33m', cian: '\x1b[36m'
}
const coloresNombre = ['\x1b[36m', '\x1b[35m', '\x1b[34m', '\x1b[33m', '\x1b[32m', '\x1b[96m', '\x1b[95m', '\x1b[94m']
const pintar = (color, texto) => `${color}${texto}${C.reset}`
const hora = () => new Date().toTimeString().slice(0, 5)

// Los mensajes los escriben otras personas: se quitan los caracteres que podrían alterar la terminal
export const limpiar = (t, max = 300) => {
  const s = String(t ?? '').replace(/\r?\n/g, ' ⏎ ').replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, '')
  const letras = [...s]
  return letras.length > max ? `${letras.slice(0, max).join('')}…` : s
}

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
  for (const r of resumen) console.log(`${pintar(C.verde, '│')} ${r}`)
  console.log(pintar(C.verde, '╰──────────────────────────────'))
}

// Los mensajes seguidos del mismo chat van bajo un solo título
export function mensaje({ idChat, chat, esGrupo, autor, texto, esComando }) {
  separadorDeDia()
  if (chatActual !== idChat) {
    chatActual = idChat
    console.log(`\n${esGrupo ? '👥' : '💬'} ${pintar(C.negrita, limpiar(chat, 40))}`)
  }
  const suma = [...autor].reduce((s, l) => s + l.codePointAt(0), 0)
  const nombre = pintar(coloresNombre[suma % coloresNombre.length], limpiar(autor, 20))
  const cuerpo = esComando ? pintar(C.negrita, limpiar(texto)) : limpiar(texto)
  console.log(`${pintar(C.gris, hora())} ${nombre}: ${cuerpo}`)
}

const estados = {
  exito: [C.verde, '✔'], error: [C.rojo, '✖'], sinPermiso: [C.amarillo, '⊘'], datos: [C.amarillo, '✍']
}
export function resultado(estado, nombre, detalle = '') {
  const [color, signo] = estados[estado]
  console.log(`      ${pintar(color, `${signo} ${nombre}`)} ${pintar(C.gris, limpiar(detalle))}`)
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
