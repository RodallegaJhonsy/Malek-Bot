import { jidNormalizedUser } from 'baileys'
import { abrirAlmacen } from '../utilidades/almacen.js'
import * as consola from '../utilidades/consola.js'
import { cuantoFalta, HORA, MINUTO, repeticion } from '../utilidades/fechas.js'
import { frase } from '../utilidades/frases.js'

// Cada recordatorio: { id, chat, autor, personas, hechos, mensajes, asunto, evento, inicio, cada, unidad, hasta, proximo, vez, fallos }
// "personas" son a quienes se menciona, "hechos" quienes ya cumplieron y "mensajes" los avisos enviados.
// "evento" es la fecha de lo que se recuerda y "proximo" la del siguiente aviso.
let almacen
function abrir() {
  if (!almacen) {
    almacen = abrirAlmacen('recordatorios', { ultimoId: 0, lista: [] })
    // Los que se crearon antes de poder mencionar a otros
    for (const r of almacen.datos.lista) {
      r.personas ??= [r.autor]
      r.hechos ??= []
      r.mensajes ??= []
    }
  }
  return almacen
}
const terminados = new Set() // avisos de recordatorios que ya no existen, para reaccionar si responden "ya"
export const faltan = r => r.personas.filter(p => !r.hechos.includes(p))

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
    const nuevo = { id: ++d.ultimoId, ...datos, hechos: [], mensajes: [], proximo: datos.inicio, vez: 0, fallos: 0 }
    d.lista.push(nuevo)
    await guardar()
    return nuevo
  },
  async quitar(id) {
    const { datos: d, guardar } = abrir()
    for (const m of d.lista.find(r => r.id === id)?.mensajes ?? []) terminados.add(m)
    d.lista = d.lista.filter(r => r.id !== id)
    await guardar()
  },
  // Marca la tarea como hecha para una persona. Devuelve:
  //   'ajeno' no es para ella · 'sigue' se repite sin fin, así que volverá · 'faltan' quedan otros · 'completo'
  async hecho(r, ids) {
    const mios = ids.map(jidNormalizedUser)
    const yo = r.personas.find(p => mios.includes(p))
    if (!yo) return 'ajeno'
    if (r.cada && !r.evento && !r.hasta) return 'sigue'
    if (!r.hechos.includes(yo)) r.hechos.push(yo)
    if (!faltan(r).length) { await this.quitar(r.id); return 'completo' }
    await abrir().guardar()
    return 'faltan'
  }
}

async function avisar(sock, r, ahora) {
  const tarde = ahora - r.proximo > 10 * MINUTO
  const personas = faltan(r)
  const m = await sock.sendMessage(r.chat, {
    text: frase(r.evento ? 'recordatorio.avisoConFecha' : 'recordatorio.aviso', {
      persona: personas.map(p => `@${p.split('@')[0]}`).join(' '),
      asunto: r.asunto,
      falta: r.evento ? cuantoFalta(r.evento, ahora) : '',
      id: r.id
    }, tarde ? frase('recordatorio.tarde') : ''),
    mentions: personas
  })
  if (m?.key?.id) r.mensajes = [...r.mensajes, m.key.id].slice(-20)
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

// "ya la hice", "listo", "hecho"... respondiendo a un aviso
const YA = /^(?:s[ií],?\s+)?(?:(?:ya\s+)?(?:listo|lista|hecho|hecha|termin[eé]|terminad[oa]|cumplid[oa])|ya(?:\s+(?:(?:l[oae]s?\s+)?hice|l[oae]s?\s+(?:termin[eé]|entregu[eé])|est[aá]|qued[oó]))?)[\s.!✅👍]*$/i

export async function atenderHecho(respuesta) {
  if (!respuesta.citado || !YA.test(respuesta.texto)) return
  const r = agenda.todos().find(r => r.mensajes.includes(respuesta.citado))
  if (!r) { if (terminados.has(respuesta.citado)) await respuesta.reaccionar('exito'); return }
  await responderHecho(respuesta, r)
}

export async function responderHecho({ ids, frase, responder, reaccionar }, r) {
  const resultado = await agenda.hecho(r, ids)
  if (resultado === 'ajeno') return false
  await reaccionar('exito')
  const pendientes = faltan(r)
  const m = await responder({
    text: frase(`recordatorio.hecho.${resultado}`, {
      asunto: r.asunto, id: r.id, personas: pendientes.map(p => `@${p.split('@')[0]}`).join(' ')
    }),
    mentions: resultado === 'faltan' ? pendientes : []
  })
  // Los que faltan también pueden responder a este mensaje
  if (resultado === 'faltan' && m?.key?.id) r.mensajes = [...r.mensajes, m.key.id].slice(-20)
  return true
}

export const MINIMO_ENTRE_AVISOS = HORA / 2
