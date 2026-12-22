import { readFileSync, statSync } from 'node:fs'
import { jidDecode, jidNormalizedUser } from 'baileys'
import { ajustes, privado } from '../utilidades/ajustes.js'
import { abrirAlmacen } from '../utilidades/almacen.js'
import * as consola from '../utilidades/consola.js'
import { frase as fraseBase } from '../utilidades/frases.js'
import { rutas } from '../utilidades/rutas.js'
import { grupos } from './grupos.js'

// Monedas, experiencia (XP), victorias y rangos. Cada grupo lleva su propia cuenta en datos/progreso.json.
// Los premios y los límites contra el "farmeo" están en configuracion/economia.json.
const frase = (ruta, variables) => fraseBase(ruta, { bot: ajustes.nombreBot, prefijo: ajustes.prefijo, ...variables })

let reglas, leidoEn = 0
export function economia() {
  const cambio = statSync(rutas.economia).mtimeMs
  if (!reglas || cambio !== leidoEn) {
    try {
      reglas = JSON.parse(readFileSync(rutas.economia, 'utf8'))
      leidoEn = cambio
    } catch (e) {
      if (!reglas) throw e
      consola.error('configuracion/economia.json tiene un error; sigo con la versión anterior', e)
    }
  }
  return reglas
}

let almacen, pendiente
const abrir = () => (almacen ??= abrirAlmacen('progreso', { grupos: {} }))
const guardar = () => { clearTimeout(pendiente); pendiente = undefined; return abrir().guardar() }
// La XP del chat cambia con cada mensaje: se guarda cada medio minuto y no a cada rato
const guardarLuego = () => { pendiente ??= setTimeout(() => void guardar().catch(e => consola.error('No se pudo guardar el progreso', e)), 30_000) }

const hoy = () => new Date().toLocaleDateString('sv-SE')
const normal = ids => [...new Set(ids.filter(Boolean).map(jidNormalizedUser))]
export const personasDe = chat => abrir().datos.grupos[chat] ?? []

// La ficha de una persona en un grupo. WhatsApp la identifica con su número o con un código (LID): se guardan los dos
export function fichaDe(chat, ids, nombre) {
  const lista = (abrir().datos.grupos[chat] ??= [])
  const suyos = normal(ids)
  let f = lista.find(p => p.ids.some(id => suyos.includes(id)))
  if (!f) lista.push(f = { ids: [], nombre: nombre ?? 'Sin nombre', xp: 0, monedas: 0, ganadas: 0, victorias: 0 })
  for (const id of suyos) if (!f.ids.includes(id)) f.ids.push(id)
  if (nombre) f.nombre = nombre
  if (f.hoy?.dia !== hoy()) f.hoy = { dia: hoy(), victorias: 0, xpChat: 0, xpComandos: 0, rivales: {} }
  return f
}
export const buscarFicha = (chat, ids) => personasDe(chat).find(p => p.ids.some(id => normal(ids).includes(id)))

// ── Niveles y rangos ──
export const nivelDe = xp => Math.floor(Math.sqrt(xp / economia().xpPorNivel)) + 1
export const xpParaNivel = n => economia().xpPorNivel * (n - 1) ** 2
// Rango por victorias: { emoji, nombre (en letras latinas, para la imagen), japones, siguiente, puesto }.
// Si le pasas la ficha completa, el dueño del bot recibe su rango propio
export const esDueno = f => f.ids.some(id => privado.duenos.includes(jidDecode(id)?.user))
export function rangoDe(quien) {
  const victorias = typeof quien === 'number' ? quien : quien.victorias
  if (typeof quien === 'object' && esDueno(quien) && economia().rangoDelDueno) {
    const [emoji, nombre, japones] = economia().rangoDelDueno
    return { emoji, nombre, japones, dueno: true }
  }
  const lista = economia().rangos
  const i = lista.findLastIndex(([desde]) => victorias >= desde)
  const [desde, emoji, nombre, japones] = lista[i]
  return { emoji, nombre, japones, desde, siguiente: lista[i + 1]?.[0], siguienteNombre: lista[i + 1]?.[2], puesto: i }
}
export const textoDeRango = r => `${r.emoji} ${r.nombre}${r.japones ? ` (${r.japones})` : ''}`

// Suma XP y avisa si sube de nivel
function sumarXp(f, xp) {
  const antes = nivelDe(f.xp)
  f.xp += xp
  return nivelDe(f.xp) > antes ? nivelDe(f.xp) : 0
}

// En grupos muy pequeños no hay premios: así nadie arma un grupo para jugar solo
async function grupoValido(sock, chat) {
  const g = await grupos.datos(sock, chat).catch(() => undefined)
  return (g?.participants.length ?? 0) - 1 >= economia().minimoPersonas
}

// ── Premios de los juegos ──
function premioBase(juego, { nivel = 'facil', aciertos, amigo }) {
  const valor = economia().juegos[juego]
  if (typeof valor === 'number') return Math.round(valor * (nivel === 'dificil' ? economia().dificil : 1))
  if (!valor) return 0
  if ('porAcierto' in valor) return aciertos >= valor.minimo ? Math.min(valor.maximo, aciertos * valor.porAcierto) : 0
  return (amigo ? valor.amigo : valor[nivel]) ?? 0
}

// Paga una victoria. Devuelve { monedas, xp, linea } o undefined si no hubo premio; "linea" explica qué pasó
async function pagar({ sock, chat, ids, usuario }, juego, { parte = 1, rival, ...opciones } = {}) {
  const base = premioBase(juego, opciones)
  if (!base) return undefined
  if (!(await grupoValido(sock, chat))) return { linea: frase('progreso.grupoPequeno', { minimo: economia().minimoPersonas }) }
  const r = economia()
  const f = fichaDe(chat, ids, usuario)
  if (f.hoy.victorias >= r.victoriasPorDia) return { linea: frase('progreso.topeDiario', { maximo: r.victoriasPorDia }) }
  // Contra un amigo solo cuentan unas cuantas victorias al día: si no, uno se deja ganar para el otro
  if (rival) {
    const clave = normal([rival])[0]
    if ((f.hoy.rivales[clave] ?? 0) >= r.contraLaMismaPersonaPorDia) return { linea: frase('progreso.topeRival', { maximo: r.contraLaMismaPersonaPorDia }) }
    f.hoy.rivales[clave] = (f.hoy.rivales[clave] ?? 0) + 1
  }
  f.hoy.victorias++
  const mitad = f.hoy.victorias >= r.mitadDesde ? 0.5 : 1
  const monedas = Math.max(1, Math.round(base * parte * mitad))
  const xp = Math.round(monedas * r.xpPorMoneda)
  const rangoAntes = rangoDe(f).nombre
  f.victorias++
  f.monedas += monedas
  f.ganadas += monedas
  const subio = sumarXp(f, xp)
  const rango = rangoDe(f)
  consola.info(`🪙 ${usuario}: +${monedas} monedas, +${xp} XP (${juego})`)
  const extras = [
    mitad < 1 ? frase('progreso.mitad') : '',
    subio ? frase('progreso.subioNivel', { nivel: subio }) : '',
    rango.nombre !== rangoAntes ? frase('progreso.nuevoRango', { rango: textoDeRango(rango) }) : ''
  ].filter(Boolean)
  return { monedas, xp, linea: [frase('progreso.premio', { monedas, xp }), ...extras].join('\n') }
}

// Premio para una sola persona. Devuelve el texto que va en el mensaje de victoria (puede ser '')
export async function premiar(quien, juego, opciones) {
  try {
    const pago = await pagar(quien, juego, opciones)
    if (pago) await guardar()
    return pago?.linea ?? ''
  } catch (e) {
    consola.error('No se pudo dar el premio', e)
    return ''
  }
}

// Premio para los mejores de un marcador: el primero completo, los demás una parte. "minimo": cuántos tienen que haber sumado
export async function premiarPodio({ sock, chat }, marcador, juego, { minimo = 1, ...opciones } = {}) {
  try {
    const lista = marcador.lista()
    if (lista.length < minimo) return lista.length ? frase('progreso.pocosJugadores', { minimo }) : ''
    const partes = economia().podio
    const lineas = []
    let puesto = 0
    for (const [i, p] of lista.slice(0, partes.length).entries()) {
      if (i && p.puntos < lista[i - 1].puntos) puesto = i // los empatados reciben lo mismo
      const pago = await pagar({ sock, chat, ids: p.ids, usuario: p.usuario }, juego, { ...opciones, parte: partes[puesto] })
      if (!pago) continue
      if (!pago.monedas) return pago.linea // grupo pequeño: el aviso es para todos
      lineas.push(frase('progreso.premioDe', { usuario: p.usuario, monedas: pago.monedas, xp: pago.xp }) +
        pago.linea.split('\n').slice(1).map(l => ` ${l}`).join(''))
    }
    await guardar()
    return lineas.join('\n')
  } catch (e) {
    consola.error('No se pudieron dar los premios', e)
    return ''
  }
}

// ── XP por hablar y por usar el bot ──
const letras = t => (t.match(/\p{L}/gu) ?? []).length
const avisoDeNivel = (sock, chat, f, nivel, ids) => sock.sendMessage(chat, {
  text: frase('progreso.nivelPorChat', { persona: `@${ids[0].split('@')[0]}`, nivel }), mentions: [ids[0]]
})

// Un mensaje normal en el grupo: poca XP, con espera entre uno y otro, sin repetir y con tope diario
export async function porMensaje({ sock, chat, ids, usuario, texto }) {
  const r = economia().chat
  if (letras(texto) < r.letrasMinimas || texto.trim().split(/\s+/).length < r.palabrasMinimas) return
  const f = fichaDe(chat, ids, usuario)
  const ahora = Date.now()
  const limpio = texto.toLowerCase().replace(/\s+/g, ' ').trim()
  if (ahora - (f.ultimoMensaje ?? 0) < r.cadaSegundos * 1000 || limpio === f.ultimoTexto || f.hoy.xpChat >= r.maximoPorDia) return
  if (!(await grupoValido(sock, chat))) return
  const xp = Math.min(r.xpMinimo + Math.floor(Math.random() * (r.xpMaximo - r.xpMinimo + 1)), r.maximoPorDia - f.hoy.xpChat)
  Object.assign(f, { ultimoMensaje: ahora, ultimoTexto: limpio })
  f.hoy.xpChat += xp
  const subio = sumarXp(f, xp)
  guardarLuego()
  if (subio) await avisoDeNivel(sock, chat, f, subio, f.ids)
}

// Un comando que funcionó
export async function porComando({ sock, chat, ids, usuario }) {
  const r = economia().comandos
  const f = fichaDe(chat, ids, usuario)
  const ahora = Date.now()
  if (ahora - (f.ultimoComando ?? 0) < r.cadaSegundos * 1000 || f.hoy.xpComandos >= r.maximoPorDia) return
  if (!(await grupoValido(sock, chat))) return
  const xp = Math.min(r.xp, r.maximoPorDia - f.hoy.xpComandos)
  f.ultimoComando = ahora
  f.hoy.xpComandos += xp
  const subio = sumarXp(f, xp)
  guardarLuego()
  if (subio) await avisoDeNivel(sock, chat, f, subio, f.ids)
}

// Puesto de alguien en el grupo, por XP o por monedas
export function puestoDe(chat, ficha, campo = 'xp') {
  return [...personasDe(chat)].sort((a, b) => b[campo] - a[campo]).indexOf(ficha) + 1
}

// ── Tablas: !top (XP) y !baltop (monedas) ──
const MEDALLAS = ['🥇', '🥈', '🥉']
const miles = n => n.toLocaleString('es-CO')

// Tabla del grupo, ordenada por "campo". La usan !top (XP) y !baltop (monedas)
export async function tabla({ chat, ids, frase, responder }, campo, claves) {
  const orden = personasDe(chat).filter(p => p[campo] > 0).sort((a, b) => b[campo] - a[campo])
  if (!orden.length) return responder(frase(`progreso.${claves}Vacio`))
  const lista = orden.slice(0, 10).map((p, i) => frase(`progreso.${claves}Fila`, {
    puesto: MEDALLAS[i] ?? `*${i + 1}.*`, nombre: p.nombre, valor: miles(p[campo]),
    nivel: nivelDe(p.xp), rango: rangoDe(p).emoji
  })).join('\n')
  const mia = buscarFicha(chat, ids)
  const puesto = mia?.[campo] ? puestoDe(chat, mia, campo) : 0
  await responder(frase(`progreso.${claves}`, {
    lista, total: orden.length,
    tuPuesto: puesto ? frase('progreso.tuPuesto', { puesto, valor: miles(mia[campo]) }) : frase('progreso.sinPuesto')
  }), `${claves} con ${orden.length} personas`)
}

