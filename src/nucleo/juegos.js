import { randomInt } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { premiar } from './progreso.js'
import { abrirAlmacen } from '../utilidades/almacen.js'
import * as consola from '../utilidades/consola.js'
import { Problema } from '../utilidades/problema.js'
import { rutas } from '../utilidades/rutas.js'

// ── Azar ──
// randomInt usa el azar del sistema (el mismo de la criptografía): no tiene patrones
export const azar = cuantos => randomInt(cuantos)
export const elegir = lista => lista[randomInt(lista.length)]
export function mezclar(lista) {
  const l = [...lista]
  for (let i = l.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[l[i], l[j]] = [l[j], l[i]]
  }
  return l
}

// Elige al azar sin repetir: cada chat tiene su propia "baraja" por juego y no vuelve a salir una carta
// hasta que se acaben todas. Se guarda en datos/, así que tampoco se repite al reiniciar el bot.
let almacen
export async function sinRepetir(chat, juego, opciones, clave = x => String(x)) {
  almacen ??= abrirAlmacen('juegos', { vistas: {} })
  const mias = (almacen.datos.vistas[chat] ??= {})
  const existen = new Set(opciones.map(clave))
  let vistas = (mias[juego] ?? []).filter(v => existen.has(v))
  let libres = opciones.filter(o => !vistas.includes(clave(o)))
  if (!libres.length) {
    // Baraja nueva, dejando por fuera las más recientes para que no salgan seguidas
    vistas = vistas.slice(vistas.length - Math.floor(opciones.length / 3))
    libres = opciones.filter(o => !vistas.includes(clave(o)))
  }
  const elegida = elegir(libres)
  mias[juego] = [...vistas, clave(elegida)]
  await almacen.guardar()
  return elegida
}

export const leerContenido = async nombre => JSON.parse(await readFile(`${rutas.contenido}/${nombre}.json`, 'utf8'))

// "!bandera dificil" elige el nivel; sin nada, es al azar
export function nivelPedido(texto, facilesDe100 = 50) {
  if (/^f[aá]cil/i.test(texto)) return 'facil'
  if (/^dif[ií]cil/i.test(texto)) return 'dificil'
  return azar(100) < facilesDe100 ? 'facil' : 'dificil'
}
export const SEGUNDOS = { facil: 10, dificil: 15 }

// Para las preguntas de opciones: "b", "B)" o "b." -> "B"
export const LETRAS = ['A', 'B', 'C', 'D']
export const letraDe = t => /^\s*([a-d])\s*[).]?\s*$/i.exec(t)?.[1].toUpperCase()

// ── Partidas ──
const partidas = new Map()
const partidasDe = chat => [...partidas].filter(([id]) => id.startsWith(`${chat}|`)).map(([, p]) => p)

export const partidaDe = (chat, tipo) => partidas.get(`${chat}|${tipo}`)

// De cada tipo solo cabe una partida por chat. Tipos: "rapido" (preguntas con reloj), "grupo" (partidas largas
// entre todos), "palabra", "tictactoe" y los personales, que llevan el nombre del juego y de quien juega.
export function exigirCupo(chat, tipo) {
  if (partidaDe(chat, tipo)) throw new Problema(tipo === 'rapido' ? 'juegos.yaHayUno' : 'juegos.yaHayPartida')
}

// Para no gastar una pregunta si ya hay una ronda en curso
export function exigirLibre(chat) {
  exigirCupo(chat, 'rapido')
}

// Abre una partida que escucha las respuestas a sus mensajes.
//   alResponder(r): r trae { texto, autor, usuario, responder, reaccionar, frase }
//   alVencer(): se acabó el tiempo
//   sueltas(texto, r): true si ese texto vale aunque no esté respondiendo al mensaje
//   rendir(r): qué mostrar si alguien usa !rendirse; null si esa persona no puede rendirse
export function abrirPartida(chat, tipo, { segundos, alResponder, alVencer, sueltas, rendir }) {
  const id = `${chat}|${tipo}`
  exigirCupo(chat, tipo)
  let reloj
  const pendientes = []
  const partida = {
    tipo,
    viva: true,
    mensajes: new Set(),
    sueltas,
    rendir,
    fila: Promise.resolve(),
    escuchar: m => { if (m?.key?.id) partida.mensajes.add(m.key.id) },
    // Vuelve a empezar el reloj, con el mismo tiempo o con otro
    renovar(tiempo = segundos) {
      clearTimeout(reloj)
      reloj = setTimeout(() => {
        if (!partida.viva) return
        partida.terminar()
        Promise.resolve(alVencer()).catch(e => consola.error('Error al terminar un juego', e))
      }, tiempo * 1000)
    },
    // Hace algo dentro de unos segundos, solo si la partida sigue
    despues(espera, accion) {
      pendientes.push(setTimeout(() => {
        if (partida.viva) Promise.resolve().then(accion).catch(e => consola.error('Error con la pista de un juego', e))
      }, espera * 1000))
    },
    terminar() {
      partida.viva = false
      clearTimeout(reloj)
      pendientes.forEach(clearTimeout)
      partidas.delete(id)
    },
    // Las respuestas se atienden en orden de llegada: gana quien respondió primero
    recibir(r) {
      partida.fila = partida.fila.then(() => (partida.viva ? alResponder(r) : undefined))
        .catch(e => consola.error('Error con la respuesta de un juego', e))
      return partida.fila
    }
  }
  partidas.set(id, partida)
  return partida
}

// Le pasa una respuesta al juego que la espera. Devuelve false si no era para ningún juego.
export async function atenderJuegos(r) {
  // Las preguntas con reloj van primero: una "a" suelta es para la trivia antes que para el ahorcado
  const delChat = partidasDe(r.chat).sort((a, b) => (b.tipo === 'rapido') - (a.tipo === 'rapido'))
  const partida = r.citado === undefined
    ? delChat.find(p => p.sueltas?.(r.texto, r))
    : delChat.find(p => p.mensajes.has(r.citado))
  if (!partida) return false
  await partida.recibir(r)
  return true
}

// Termina la partida más reciente que esa persona pueda abandonar
export async function rendirse(r) {
  for (const partida of partidasDe(r.chat).reverse()) {
    const final = await partida.rendir?.(r)
    if (!final || !partida.viva) continue
    partida.terminar()
    return final
  }
}

// Puntos de una partida: marcador.sumar(r), marcador.podio()
const MEDALLAS = ['🥇', '🥈', '🥉', '▫️', '▫️']
export function crearMarcador() {
  const puntos = new Map()
  const orden = () => [...puntos.values()].filter(p => p.puntos > 0).sort((a, b) => b.puntos - a.puntos)
  return {
    sumar({ autor, usuario, ids }, cuantos = 1) {
      const p = puntos.get(autor) ?? { puntos: 0 }
      puntos.set(autor, { usuario, ids: ids ?? p.ids ?? [autor], puntos: p.puntos + cuantos })
    },
    lista: orden,
    podio: () => orden().slice(0, 5).map((p, i) => `${MEDALLAS[i]} ${p.usuario}: *${p.puntos}*`).join('\n'),
    // Quien va ganando; si hay empate, nadie
    lider() {
      const [a, b] = orden()
      return a && a.puntos !== b?.puntos ? a.usuario : undefined
    }
  }
}

// Guarda la mejor marca de cada chat. Devuelve { nuevo, usuario, puntos } con la marca vigente
export async function anotarRecord(chat, juego, usuario, puntos) {
  almacen ??= abrirAlmacen('juegos', { vistas: {} })
  const delChat = ((almacen.datos.records ??= {})[chat] ??= {})
  const nuevo = puntos > (delChat[juego]?.puntos ?? 0)
  if (nuevo) {
    delChat[juego] = { usuario, puntos }
    await almacen.guardar()
  }
  return { nuevo, ...(delChat[juego] ?? { usuario, puntos: 0 }) }
}

// Ronda de una sola pregunta contra el reloj. Solo puede haber una a la vez en cada chat.
//   preguntar(): envía los mensajes y los devuelve en una lista
//   acierta(texto): true si es la respuesta
//   etapas: pistas que salen a mitad de la ronda, [{ segundos, enviar() }]
//   imagenFinal(): dibuja la imagen que acompaña el resultado
export async function rondaRapida(ctx, { nivel, segundos, preguntar, acierta, unIntento = false, sueltas, respuesta, dato = '', etapas = [], imagenFinal }) {
  const { sock, chat, frase } = ctx
  const yaJugaron = new Set()
  let inicio
  const resultado = async texto => {
    const image = await imagenFinal?.().catch(e => consola.error('No se pudo dibujar el resultado', e))
    return image ? { image, mimetype: 'image/png', caption: texto } : { text: texto }
  }
  const partida = abrirPartida(chat, 'rapido', {
    segundos: segundos + 1, // un segundo de gracia por la demora de WhatsApp
    sueltas,
    async alResponder(r) {
      if (unIntento && yaJugaron.has(r.autor)) return
      yaJugaron.add(r.autor)
      if (!acierta(r.texto)) return r.reaccionar('error')
      partida.terminar()
      const tiempo = ((Date.now() - inicio) / 1000).toFixed(1)
      consola.resultado('exito', 'juegos', `${r.usuario} acertó en ${tiempo} s`)
      await r.reaccionar('exito')
      const premio = await premiar(r, ctx.comando, { nivel })
      await r.responder(await resultado(frase('juegos.gano', { usuario: r.usuario, respuesta, tiempo, premio }, dato)))
    },
    alVencer: async () => sock.sendMessage(chat, await resultado(frase('juegos.tiempo', { respuesta }, dato)))
  })
  try {
    for (const m of await preguntar()) partida.escuchar(m)
    inicio = Date.now()
    if (!partida.viva) return
    partida.renovar()
    for (const etapa of etapas) {
      partida.despues(etapa.segundos, async () => partida.escuchar(await etapa.enviar()))
    }
  } catch (e) {
    partida.terminar()
    throw e
  }
}
