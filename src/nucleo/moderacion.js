import { isPnUser, jidDecode, jidNormalizedUser } from 'baileys'
import { ajustes } from '../utilidades/ajustes.js'
import { abrirAlmacen } from '../utilidades/almacen.js'
import * as consola from '../utilidades/consola.js'
import { escribirDuracion, MINUTO } from '../utilidades/fechas.js'
import { frase as fraseBase } from '../utilidades/frases.js'
import { leerTexto } from '../utilidades/lectura.js'
import { arroba, buscarPersonas, esDuenoDelBot, mismaPersona } from '../utilidades/personas.js'
import { grupos } from './grupos.js'

// Reglas de cada grupo: advertencias, silenciados, vetados, antilink, antispam, bienvenida y despedida.
// Se guardan en datos/moderacion.json. No se aplican a los admins ni al dueño del bot.
export const MAX_AVISOS = 3
// Antispam: demasiados mensajes seguidos, o el mismo repetido
const SPAM = { mensajes: 8, segundos: 8, iguales: 5, segundosIguales: 30, silencio: 5 * MINUTO }

const frase = (ruta, variables) => fraseBase(ruta, { bot: ajustes.nombreBot, prefijo: ajustes.prefijo, ...variables })

let almacen
const abrir = () => (almacen ??= abrirAlmacen('moderacion', { grupos: {} }))
export const guardarReglas = () => abrir().guardar()
export function reglasDe(chat) {
  const todos = abrir().datos.grupos
  return (todos[chat] ??= { avisos: [], silenciados: [], vetados: [], antilink: '', antispam: false, welcome: { activo: false, texto: '' }, goodbye: { activo: false, texto: '' } })
}

// ── Personas ──
// WhatsApp identifica a la gente con su número o con un código (LID): se guardan los dos y basta con que uno coincida
const normal = ids => [...new Set(ids.filter(Boolean).map(jidNormalizedUser))]
export const idsDe = p => normal([p.id, p.lid, p.phoneNumber])
export const buscarFicha = (lista, ids) => lista.find(f => f.ids.some(id => normal(ids).includes(id)))
export const quitarFicha = (lista, ficha) => void lista.splice(lista.indexOf(ficha), 1)

const nombres = new Map() // los nombres solo llegan con los mensajes, así que se recuerdan los últimos
const recordarNombre = (ids, nombre) => {
  if (nombres.size > 3000) nombres.clear()
  for (const id of normal(ids)) nombres.set(id, nombre)
}
export function nombreDe(ids) {
  const conocido = normal(ids).map(id => nombres.get(id)).find(Boolean)
  const numero = jidDecode(normal(ids).find(isPnUser))?.user
  return conocido ?? (numero ? `·${numero.slice(-4)}` : 'Sin nombre')
}

// Las personas señaladas en un comando, ya revisadas: ni admins, ni el bot, ni su dueño
export async function personasParaModerar({ msg, datos, datosGrupo, idsDelBot, fallar, frase }, maximo = 5) {
  const personas = buscarPersonas((await datosGrupo()).participants, msg, datos)
  if (!personas.length) fallar(frase('grupo.aQuien'))
  if (personas.length > maximo) fallar(frase(maximo === 1 ? 'grupo.soloUno' : 'grupo.muchos'))
  for (const p of personas) {
    if (mismaPersona(p, idsDelBot)) fallar(frase('grupo.noAlBot'))
    if (esDuenoDelBot(p)) fallar(frase('grupo.noAlDueno'))
    if (p.admin) fallar(frase('grupo.noAdmins'))
  }
  return personas
}

// Saca personas del grupo. Devuelve las que de verdad salieron
export async function sacar(sock, chat, personas) {
  const resultado = await sock.groupParticipantsUpdate(chat, personas.map(p => p.id), 'remove')
  grupos.olvidar(chat)
  return personas.filter(p => resultado.some(r => r.status === '200' && mismaPersona(p, [r.jid, r.phoneNumber])))
}

// Suma una advertencia; con la tercera, la persona sale del grupo. Devuelve el mensaje que hay que enviar
export async function advertir(sock, chat, persona, motivo) {
  const reglas = reglasDe(chat)
  let ficha = buscarFicha(reglas.avisos, idsDe(persona))
  if (!ficha) reglas.avisos.push(ficha = { ids: idsDe(persona), van: 0 })
  ficha.van++
  ficha.nombre = nombreDe(ficha.ids)
  const datos = { persona: arroba(persona), motivo, van: ficha.van, maximo: MAX_AVISOS }
  const mentions = [persona.id]
  if (ficha.van < MAX_AVISOS) {
    await guardarReglas()
    return { text: frase('moderacion.aviso', datos), mentions }
  }
  const salio = (await sacar(sock, chat, [persona]).catch(e => (consola.error('No se pudo sacar a alguien con 3 avisos', e), []))).length
  if (salio) quitarFicha(reglas.avisos, ficha)
  await guardarReglas()
  return { text: frase(salio ? 'moderacion.avisoFinal' : 'moderacion.avisoNoSalio', datos), mentions }
}

export async function silenciar(chat, personas, duracion) {
  const { silenciados } = reglasDe(chat)
  for (const p of personas) {
    const previa = buscarFicha(silenciados, idsDe(p))
    if (previa) quitarFicha(silenciados, previa)
    silenciados.push({ ids: idsDe(p), nombre: nombreDe(idsDe(p)), hasta: Date.now() + duracion })
  }
  await guardarReglas()
}

// ── Enlaces ──
const INVITACION = /\b(chat\.whatsapp\.com|whatsapp\.com\/channel)\/\S+/i
const ENLACE = /\b(?:https?:\/\/|www\.)\S+|(?<![@\w.-])(?:[\w-]+\.)+(?:com|net|org|edu|gov|info|xyz|app|shop|online|site|tv|gg)\b|(?<![@\w.-])(?:[\w-]+\.)+(?:co|me|ly|be|io|gl|to|cc|us|es|mx|ar|cl|pe|ve|ec|br|ai|link|live|page|dev|store)\/\S+/i
export function traeEnlace(texto, modo) {
  return modo === 'grupos' ? INVITACION.test(texto) : INVITACION.test(texto) || ENLACE.test(texto)
}

// ── Mensajes seguidos ──
const recientes = new Map() // chat|persona -> [{ fecha, peso, texto, key }]
function esSpam(chat, id, msg, texto) {
  // Cuenta la hora en que se escribió: al volver la conexión llegan muchos mensajes viejos de golpe
  const fecha = Number(msg.messageTimestamp) * 1000 || Date.now()
  const clave = `${chat}|${id}`
  if (recientes.size > 2000) recientes.clear()
  const lista = (recientes.get(clave) ?? []).filter(m => Math.abs(fecha - m.fecha) < SPAM.segundosIguales * 1000)
  // Un álbum de fotos llega como muchos mensajes: cada foto o video cuenta menos
  const esFoto = !!(msg.message.imageMessage || msg.message.videoMessage)
  lista.push({ fecha, peso: esFoto ? 0.3 : 1, texto: texto.toLowerCase(), key: msg.key })
  recientes.set(clave, lista)
  const seguidos = lista.filter(m => Math.abs(fecha - m.fecha) <= SPAM.segundos * 1000).reduce((s, m) => s + m.peso, 0)
  const iguales = texto ? lista.filter(m => m.texto === texto.toLowerCase()).length : 0
  if (seguidos < SPAM.mensajes && iguales < SPAM.iguales) return undefined
  recientes.delete(clave)
  return lista.map(m => m.key)
}

const filas = new Map() // los mensajes de un mismo grupo se revisan en orden
// Revisa un mensaje de alguien que no es admin. Devuelve true si se borró y no hay que atenderlo
export function moderar(m) {
  recordarNombre(m.ids, m.usuario)
  const r = abrir().datos.grupos[m.chat]
  if (!r || !(r.silenciados.length || r.antilink || r.antispam)) return false
  const turno = (filas.get(m.chat) ?? Promise.resolve()).then(() => revisar(m, r)).catch(e => {
    consola.error('Error al moderar un mensaje', e)
    return false
  })
  filas.set(m.chat, turno)
  return turno
}

async function revisar({ sock, msg, chat, ids, usuario, invitacion }, r) {
  const texto = leerTexto(msg.message)
  const silencio = buscarFicha(r.silenciados, ids)
  if (silencio && Date.now() >= silencio.hasta) {
    quitarFicha(r.silenciados, silencio)
    await guardarReglas()
  }
  const callado = silencio && Date.now() < silencio.hasta
  const enlace = !callado && r.antilink && (invitacion || traeEnlace(texto, r.antilink))
  const spam = !callado && !enlace && r.antispam ? esSpam(chat, jidNormalizedUser(ids[0]), msg, texto) : undefined
  if (!callado && !enlace && !spam) return false

  // Antes de castigar se confirma con WhatsApp: si no responde, es mejor no hacer nada
  const { participants } = await grupos.datos(sock, chat)
  const persona = participants.find(p => mismaPersona(p, ids)) ?? { id: jidNormalizedUser(ids[0]) }
  if (persona.admin || esDuenoDelBot(persona)) return false
  const soyAdmin = await grupos.esAdmin(sock, chat, [sock.user?.id, sock.user?.lid].filter(Boolean))
  if (!soyAdmin) {
    consola.aviso('No puedo borrar mensajes: el bot ya no es admin del grupo')
    return callado // aunque no se pueda borrar, a un silenciado no se le atiende
  }
  const borrar = key => sock.sendMessage(chat, { delete: key }).catch(e => consola.error('No se pudo borrar un mensaje', e))
  if (callado) {
    await borrar(msg.key)
    consola.info(`🔇 Se borró un mensaje de ${usuario}, que está en silencio`)
    return true
  }
  if (enlace) {
    await borrar(msg.key)
    consola.info(`🔗 Se borró un enlace de ${usuario}`)
    await sock.sendMessage(chat, await advertir(sock, chat, persona, frase('moderacion.motivoEnlace')))
    return true
  }
  await silenciar(chat, [persona], SPAM.silencio)
  for (const key of spam) await borrar(key)
  consola.info(`🚨 ${usuario} quedó en silencio por spam`)
  await sock.sendMessage(chat, {
    text: frase('moderacion.spam', { persona: arroba(persona), tiempo: escribirDuracion(SPAM.silencio) }), mentions: [persona.id]
  })
  return true
}

// ── Entradas y salidas ──
export const saludo = (tipo, texto, { personas, grupo, total }) => {
  const datos = { persona: personas.map(arroba).join(' '), grupo, total }
  const propio = texto.replace(/\{(persona|grupo|total)\}/g, (_, k) => datos[k])
  return { text: frase(`moderacion.${tipo}`, { ...datos, texto: propio || frase(`moderacion.${tipo}Texto`, datos) }), mentions: personas.map(p => p.id) }
}

export async function atenderMovimiento(sock, { id: chat, author, participants, action }) {
  if (action !== 'add' && action !== 'remove') return
  const r = abrir().datos.grupos[chat]
  if (!r) return
  const bot = [sock.user?.id, sock.user?.lid].filter(Boolean)
  let personas = participants.filter(p => !mismaPersona(p, bot))
  if (!personas.length) return

  if (action === 'remove') {
    // Si lo sacó el bot, ya hay un mensaje que lo cuenta
    if (!r.goodbye.activo || mismaPersona({ id: author }, bot)) return
    const g = await grupos.datos(sock, chat)
    return sock.sendMessage(chat, saludo('goodbye', r.goodbye.texto, { personas, grupo: g.subject, total: g.participants.length }))
  }

  if (!r.vetados.length && !r.welcome.activo) return
  const g = await grupos.datos(sock, chat)
  // El aviso puede traer solo el LID: en los datos del grupo también está el número
  personas = personas.map(p => ({ ...p, ...g.participants.find(x => mismaPersona(x, idsDe(p))) }))
  const vetados = personas.filter(p => buscarFicha(r.vetados, idsDe(p)) && !esDuenoDelBot(p))
  if (vetados.length) {
    const fuera = await sacar(sock, chat, vetados).catch(() => [])
    consola.info(`⛔ Intentaron volver ${vetados.length} personas vetadas; salieron ${fuera.length}`)
    const clave = fuera.length === vetados.length ? 'moderacion.vetadoVolvio' : 'moderacion.vetadoSigue'
    await sock.sendMessage(chat, { text: frase(clave, { personas: vetados.map(arroba).join(' ') }), mentions: vetados.map(p => p.id) })
  }
  const nuevos = personas.filter(p => !vetados.includes(p))
  if (r.welcome.activo && nuevos.length) {
    await sock.sendMessage(chat, saludo('welcome', r.welcome.texto, { personas: nuevos, grupo: g.subject, total: g.participants.length - vetados.length }))
  }
}

// !welcome y !goodbye funcionan igual: on, off, normal o un texto propio
export async function configurarSaludo(ctx, tipo) {
  const { chat, texto, autor, responder, frase, datosGrupo, fallar } = ctx
  const reglas = reglasDe(chat)
  const s = reglas[tipo]
  const orden = texto.toLowerCase()
  if ([...texto].length > 1000) fallar(frase('moderacion.textoLargo'))
  if (orden === 'on' || orden === 'off') s.activo = orden === 'on'
  else if (orden === 'normal') Object.assign(s, { activo: true, texto: '' })
  else if (texto) Object.assign(s, { activo: true, texto })
  if (texto) await guardarReglas()

  const estado = frase(s.activo ? 'moderacion.encendido' : 'moderacion.apagado')
  await responder(frase('moderacion.saludoEstado', { estado, tipo, etiquetas: '{persona}, {grupo} y {total}' }), `${tipo} ${s.activo ? 'encendido' : 'apagado'}`)
  if (!s.activo) return
  const g = await datosGrupo()
  const yo = g.participants.find(p => mismaPersona(p, [autor])) ?? { id: autor }
  const ejemplo = saludo(tipo, s.texto, { personas: [yo], grupo: g.subject, total: g.participants.length })
  await ctx.sock.sendMessage(chat, ejemplo)
}
