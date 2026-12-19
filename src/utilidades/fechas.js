// Todas las fechas usan la hora de "zonaHoraria" (ajustes.json)
export const MINUTO = 60_000
export const HORA = 60 * MINUTO
export const DIA = 24 * HORA

// "2026-12-25T07:00" -> milisegundos. Devuelve undefined si la fecha no existe (30 de febrero)
export function leerFecha(texto) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(texto ?? '')
  if (!m) return
  const [anio, mes, dia, hora, minuto] = m.slice(1).map(Number)
  const f = new Date(anio, mes - 1, dia, hora, minuto)
  if (f.getMonth() !== mes - 1 || f.getDate() !== dia || hora > 23 || minuto > 59) return
  return f.getTime()
}

export const escribirDia = ms =>
  new Date(ms).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const escribirHora = ms =>
  new Date(ms).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true })
export const escribirFecha = ms => `${escribirDia(ms)}, ${escribirHora(ms)}`

const medianoche = ms => new Date(ms).setHours(0, 0, 0, 0)
export const diasHasta = (ms, desde = Date.now()) => Math.round((medianoche(ms) - medianoche(desde)) / DIA)

export function cuantoFalta(ms, desde = Date.now()) {
  const dias = diasHasta(ms, desde)
  if (dias < 0) return 'ya pasó'
  return dias === 0 ? 'es hoy' : dias === 1 ? 'es mañana' : `faltan ${dias} días`
}

// La repetición número "vez" contando desde "inicio". Los días y meses respetan el calendario:
// cada mes desde el 31 cae el último día de los meses cortos.
export function repeticion(inicio, cada, unidad, vez) {
  const n = cada * vez
  if (unidad === 'minutos') return inicio + n * MINUTO
  if (unidad === 'horas') return inicio + n * HORA
  const f = new Date(inicio)
  if (unidad === 'meses') {
    const dia = f.getDate()
    f.setDate(1)
    f.setMonth(f.getMonth() + n)
    f.setDate(Math.min(dia, new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate()))
    return f.getTime()
  }
  f.setDate(f.getDate() + n * (unidad === 'semanas' ? 7 : 1))
  return f.getTime()
}

// "cada 2 días", "cada semana", "una sola vez"
const nombres = { minutos: ['minuto', 'minutos'], horas: ['hora', 'horas'], dias: ['día', 'días'], semanas: ['semana', 'semanas'], meses: ['mes', 'meses'] }
export const escribirCada = r => (r.cada ? `cada ${r.cada === 1 ? nombres[r.unidad][0] : `${r.cada} ${nombres[r.unidad][1]}`}` : 'una sola vez')

// "10m", "2 horas", "1d" -> milisegundos. undefined si no hay ninguna duración
const UNIDADES = { m: MINUTO, h: HORA, d: DIA }
export function leerDuracion(texto) {
  const r = /(?<![\w@])(\d{1,4})\s*(m|min|mins|minutos?|h|hrs?|horas?|d|d[ií]as?)(?![\p{L}\d])/iu.exec(texto)
  return r ? Number(r[1]) * UNIDADES[r[2][0].toLowerCase()] : undefined
}
export function escribirDuracion(ms) {
  const [n, uno, varios] = ms >= DIA ? [ms / DIA, 'día', 'días'] : ms >= HORA ? [ms / HORA, 'hora', 'horas'] : [ms / MINUTO, 'minuto', 'minutos']
  const entero = Math.max(1, Math.round(n))
  return `${entero} ${entero === 1 ? uno : varios}`
}
