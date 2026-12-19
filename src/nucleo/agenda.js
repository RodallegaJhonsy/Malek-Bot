import { abrirAlmacen } from '../utilidades/almacen.js'
import * as consola from '../utilidades/consola.js'
import { cuantoFalta, HORA, MINUTO, repeticion } from '../utilidades/fechas.js'
import { frase } from '../utilidades/frases.js'

// Cada recordatorio: { id, chat, autor, asunto, evento, inicio, cada, unidad, hasta, proximo, vez, fallos }
// "evento" es la fecha de lo que se recuerda y "proximo" la del siguiente aviso.
let almacen
const abrir = () => (almacen ??= abrirAlmacen('recordatorios', { ultimoId: 0, lista: [] }))

// Busca el siguiente aviso después de "desde". Sin más avisos devuelve undefined.
function siguiente(r, desde) {
  const opciones = []
  if (r.cada) {
    let vez = r.vez
    let fecha
    do fecha = repeticion(r.inicio, r.cada, r.unidad, ++vez)
    while (fecha <= desde)
    if (!r.hasta || fecha <= r.hasta) opciones.push({ proximo: fecha, vez })
  }
  // Aunque la repetición no caiga justo, el día del evento siempre avisa
  if (r.cada && r.evento > desde) opciones.push({ proximo: r.evento, vez: r.vez })
  return opciones.sort((a, b) => a.proximo - b.proximo)[0]
}

export const agenda = {
  todos: () => abrir().datos.lista,
  async agregar(datos) {
    const { datos: d, guardar } = abrir()
    const nuevo = { id: ++d.ultimoId, ...datos, proximo: datos.inicio, vez: 0, fallos: 0 }
    d.lista.push(nuevo)
    await guardar()
    return nuevo
  },
  async quitar(id) {
    const { datos: d, guardar } = abrir()
    d.lista = d.lista.filter(r => r.id !== id)
    await guardar()
  }
}

async function avisar(sock, r, ahora) {
  const tarde = ahora - r.proximo > 10 * MINUTO
  await sock.sendMessage(r.chat, {
    text: frase(r.evento ? 'recordatorio.avisoConFecha' : 'recordatorio.aviso', {
      persona: `@${r.autor.split('@')[0]}`,
      asunto: r.asunto,
      falta: r.evento ? cuantoFalta(r.evento, ahora) : '',
      id: r.id
    }, tarde ? frase('recordatorio.tarde') : ''),
    mentions: [r.autor]
  })
  consola.bien(`⏰ Recordatorio ${r.id} enviado`)
}

// Mira cada 20 segundos si hay algo que recordar. Si el bot estuvo apagado, avisa una sola vez al volver.
export function iniciarAgenda(sock, estaConectado) {
  let ocupado = false
  setInterval(async () => {
    if (ocupado || !estaConectado()) return
    ocupado = true
    try {
      const { guardar } = abrir()
      for (const r of agenda.todos().filter(r => r.proximo <= Date.now())) {
        const ahora = Date.now()
        try {
          await avisar(sock, r, ahora)
          r.fallos = 0
        } catch (e) {
          r.fallos++
          consola.error(`No pude enviar el recordatorio ${r.id} (intento ${r.fallos}): ${e.message}`)
          if (r.fallos < 5) { r.proximo = ahora + r.fallos * 5 * MINUTO; await guardar(); continue }
        }
        const proximo = siguiente(r, ahora)
        if (proximo && r.fallos < 5) { Object.assign(r, proximo); await guardar() } else await agenda.quitar(r.id)
      }
    } catch (e) {
      consola.error('Problema con los recordatorios', e)
    }
    ocupado = false
  }, 20_000)
  const total = agenda.todos().length
  if (total) consola.info(`⏰ ${total} ${total === 1 ? 'recordatorio activo' : 'recordatorios activos'}`)
}

export const MINIMO_ENTRE_AVISOS = HORA / 2
