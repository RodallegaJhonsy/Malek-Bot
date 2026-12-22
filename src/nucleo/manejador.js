import { isJidBroadcast, isJidGroup, isJidNewsletter, jidNormalizedUser } from 'baileys'
import { ajustes, privado } from '../utilidades/ajustes.js'
import * as consola from '../utilidades/consola.js'
import { categorias, frase as fraseBase, tarjeta } from '../utilidades/frases.js'
import { describir, describirCitado, esInvitacion, identidades, leerTexto, numeroDe } from '../utilidades/lectura.js'
import { contextoDe } from '../utilidades/personas.js'
import { Problema } from '../utilidades/problema.js'
import { distancia } from '../utilidades/textos.js'
import { atenderHecho } from './agenda.js'
import { comandos } from './comandos.js'
import { grupos } from './grupos.js'
import { atenderJuegos } from './juegos.js'
import { moderar } from './moderacion.js'
import { bloqueoDe, estaApagado } from './control.js'
import { porComando, porMensaje } from './progreso.js'

class Fallo extends Error {} // error esperado: su texto se le muestra a la persona
class Demora extends Error {}

const motivos = { soloDueno: 'solo para el dueño', soloAdmin: 'solo para admins', soloGrupo: 'solo en grupos', botSinAdmin: 'el bot no es admin' }

const usoDe = c => `${ajustes.prefijo}${c.nombre}${c.uso ? ` ${c.uso}` : ''}`

// ¿El error es de la conexión y no del comando?
const CODIGOS_DE_RED = /ENOTFOUND|EAI_AGAIN|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|UND_ERR/
const esDeRed = e => CODIGOS_DE_RED.test(`${e?.code} ${e?.cause?.code}`) || e?.message === 'fetch failed' || e?.name === 'TimeoutError'

function parecido(nombre, lista) {
  const limite = nombre.length <= 4 ? 1 : 2
  const [mejor] = lista
    .flatMap(c => [c.nombre, ...c.alias])
    .map(n => ({ n, d: distancia(nombre.toLowerCase(), n) }))
    .sort((x, y) => x.d - y.d)
  return mejor && mejor.d <= limite ? mejor.n : undefined
}

function conLimite(promesa, segundos) {
  let reloj
  const limite = new Promise((_, no) => { reloj = setTimeout(() => no(new Demora()), segundos * 1000) })
  return Promise.race([promesa, limite]).finally(() => clearTimeout(reloj))
}

export function crearManejador(sock, { reiniciar } = {}) {
  const ultimoUso = new Map()

  // true = puede seguir; 'avisar' = primera vez que se apura; false = ignorar
  function controlarRitmo(autor) {
    const ahora = Date.now()
    const previo = ultimoUso.get(autor)
    if (previo && ahora - previo.fecha < ajustes.segundosEntreComandos * 1000) {
      if (previo.avisado) return false
      previo.avisado = true
      return 'avisar'
    }
    if (ultimoUso.size > 1000) ultimoUso.clear()
    ultimoUso.set(autor, { fecha: ahora, avisado: false })
    return true
  }

  return async function manejar(msg) {
    const { key } = msg
    const chat = key.remoteJid
    if (!msg.message || !chat || isJidBroadcast(chat) || isJidNewsletter(chat)) return
    const contenido = describir(msg.message)
    if (!contenido) return

    // ── Quién y dónde ──
    const esGrupo = !!isJidGroup(chat)
    const numero = numeroDe(key)
    // Lo que escribes desde el propio número del bot también cuenta como dueño
    const esDueno = !!key.fromMe || (!!numero && privado.duenos.includes(numero))
    const usuario = consola.limpiar(msg.pushName || (key.fromMe ? 'Tú' : numero) || 'Alguien', 40)
    const texto = leerTexto(msg.message)
    const esPrincipal = texto.startsWith(ajustes.prefijo)
    const prefijo = esPrincipal ? ajustes.prefijo : ajustes.otrosPrefijos.find(p => texto.startsWith(p)) ?? ''
    const pedido = texto.slice(prefijo.length)
    const [nombre = '', ...datos] = prefijo
      ? pedido.trim().split(/\s+/)
      : []
    // Evita confundir "!!!" o "!?" con un comando
    // Con los otros prefijos solo cuenta si el comando existe: "$5000" o "#viernes" son mensajes normales
    const pareceComando = esPrincipal
      ? /^[\p{L}\p{N}]/u.test(nombre)
      : !!prefijo && !/^\s/.test(pedido) && !!comandos.buscar(nombre)

    const esAdmin = esGrupo && (await grupos.esAdmin(sock, chat, identidades(key)).catch(() => false))

    // ── Terminal ──
    const ver = ajustes.mostrarEnTerminal
    if (pareceComando || ver === 'todos' || (ver === 'grupos' && esGrupo)) {
      const ficha = esGrupo ? await grupos.ficha(sock, chat) : { idChat: chat, chat: 'Privado', esGrupo }
      consola.mensaje({
        ...ficha,
        autor: usuario,
        numero,
        rol: esDueno ? 'dueno' : esAdmin ? 'admin' : 'nadie',
        texto: contenido,
        citado: describirCitado(msg.message),
        esComando: pareceComando
      })
    }
    if (ajustes.soloEnGrupos && !esGrupo && !esDueno) return
    // Con el bot apagado en el grupo solo se escucha al dueño cuando lo vuelve a encender
    if (esGrupo && estaApagado(chat) && !(esDueno && pareceComando && comandos.buscar(nombre)?.nombre === 'bot')) return

    // ── Silenciados, enlaces y spam ──
    if (esGrupo && !esAdmin && !esDueno && (await moderar({ sock, msg, chat, usuario, ids: identidades(key), invitacion: esInvitacion(msg.message) }))) return
    // A quien el dueño bloqueó, el bot no le hace caso en ningún grupo
    if (!esDueno && bloqueoDe(identidades(key))) return

    // ── Herramientas para responder ──
    const comando = pareceComando ? comandos.buscar(nombre) : undefined
    const autor = jidNormalizedUser(key.participant || chat)
    const frase = (ruta, variables, extra) =>
      fraseBase(ruta, {
        bot: ajustes.nombreBot,
        prefijo: ajustes.prefijo,
        usuario,
        premio: '',
        comando: comando?.nombre ?? consola.limpiar(nombre, 20),
        ...variables
      }, extra)
    let respondido = '' // para mostrar en la terminal qué contestó el bot
    // El segundo dato es opcional: un resumen para la terminal cuando la respuesta es larga
    const responder = (c, resumen) => {
      const listo = typeof c === 'string' ? { text: c } : c
      if (listo.text === '') return
      const tipo = ['image', 'video', 'audio', 'sticker', 'document'].find(t => t in listo)
      respondido = resumen ? `respondió: ${resumen}` : tipo ? `envió ${tipo}` : `respondió: ${(listo.text ?? 'otro contenido').split('\n').filter(l => /[A-Za-z]{2}/.test(l)).join(' ').replace(/\s+/g, ' ').trim()}`
      return sock.sendMessage(chat, listo, { quoted: msg })
    }
    const reaccionar = async tipo => {
      const emoji = frase(`reacciones.${tipo}`)
      if (!ajustes.reaccionar || !emoji) return
      await sock.sendMessage(chat, { react: { text: emoji, key } }).catch(e => consola.error('No se pudo reaccionar', e))
    }
    const terminar = async (reaccion, aviso) => {
      await reaccionar(reaccion)
      if (aviso) await Promise.resolve(responder(aviso)).catch(e => consola.error('No se pudo responder', e))
    }

    // ── Respuestas a un juego o a un recordatorio ──
    if (!pareceComando) {
      const respuesta = {
        sock, msg, chat, autor, usuario, texto, frase, responder, reaccionar,
        ids: identidades(key),
        citado: contextoDe(msg).stanzaId || undefined
      }
      if (texto && !(await atenderJuegos(respuesta))) await atenderHecho(respuesta)
      if (esGrupo && texto) await porMensaje(respuesta).catch(e => consola.error('No se pudo sumar la XP', e))
      return
    }

    const ritmo = controlarRitmo(key.fromMe ? 'yo' : jidNormalizedUser(key.participant || chat))
    if (ritmo === false) return
    if (ritmo === 'avisar') {
      consola.resultado('espera', nombre, 'va muy rápido, se ignora')
      return reaccionar('espera')
    }
    if (!comando) {
      const sugerencia = nombre.length <= 20 && parecido(nombre, comandos.lista().filter(c => c.permiso !== 'dueno' || esDueno))
      consola.resultado('noExiste', nombre, 'ese comando no existe', sugerencia && `sugerí ${sugerencia}`)
      return terminar('noExiste', sugerencia ? frase('avisos.parecido', { sugerencia }) : frase('avisos.noExiste'))
    }

    // ── Reglas y ejecución ──
    const inicio = Date.now()
    const tiempo = () => consola.duracion(Date.now() - inicio)
    const ruta = `${comando.categoria}/${comando.nombre}`
    const negar = aviso => {
      consola.resultado('sinPermiso', ruta, motivos[aviso])
      return terminar('sinPermiso', frase(`avisos.${aviso}`))
    }
    try {
      if (comando.permiso === 'dueno' && !esDueno) return await negar('soloDueno')
      if ((comando.soloGrupo || comando.permiso === 'admin') && !esGrupo) return await negar('soloGrupo')
      // El dueño del bot también tiene que ser admin del grupo
      if (comando.permiso === 'admin' && !esAdmin) return await negar('soloAdmin')
      const idsDelBot = [sock.user?.id, sock.user?.lid].filter(Boolean)
      const esBotAdmin = esGrupo && (await grupos.esAdmin(sock, chat, idsDelBot).catch(() => false))
      if (comando.botAdmin && !esBotAdmin) return await negar('botSinAdmin')
      if (datos.length < comando.minimoDatos) {
        consola.resultado('datos', ruta, 'faltaron datos')
        return await terminar('error', frase('avisos.faltanDatos', { uso: usoDe(comando) }))
      }

      await reaccionar('cargando')
      const contexto = {
        sock, msg, chat, autor, usuario, numero, datos, esGrupo, esDueno, comandos, categorias, ajustes, frase, tarjeta, responder, usoDe, reiniciar,
        idsDelBot, esBotAdmin, comando: comando.nombre, ids: identidades(key),
        rango: esDueno ? 'dueno' : esAdmin ? 'admin' : 'todos',
        texto: pedido.trim().slice(nombre.length).trim(),
        datosGrupo: () => (esGrupo ? grupos.datos(sock, chat) : undefined),
        fallar: motivo => { throw new Fallo(motivo) }
      }
      await conLimite(Promise.resolve(comando.ejecutar(contexto)), comando.segundosMaximos ?? ajustes.segundosMaximosPorComando)
      if (comando.botAdmin) grupos.olvidar(chat) // pudo cambiar el grupo: volver a pedir sus datos
      await reaccionar('exito')
      consola.resultado('exito', ruta, tiempo(), respondido)
      if (esGrupo) await porComando({ sock, chat, ids: identidades(key), usuario }).catch(e => consola.error('No se pudo sumar la XP', e))
    } catch (error) {
      const e = error instanceof Problema ? new Fallo(frase(error.clave) || error.clave) : error
      if (e instanceof Fallo) {
        consola.resultado('error', ruta, tiempo(), e.message)
        return terminar('error', frase('avisos.fallar', { motivo: e.message }))
      }
      if (e instanceof Demora) {
        consola.resultado('error', ruta, tiempo(), 'tardó demasiado')
        return terminar('error', frase('avisos.tardoMucho'))
      }
      if (esDeRed(e)) {
        consola.resultado('error', ruta, tiempo(), `sin conexión: ${e.cause?.code ?? e.code ?? e.message}`)
        return terminar('error', frase('avisos.sinInternet'))
      }
      // Respuestas de WhatsApp: no autorizado, prohibido, no permitido, demasiadas peticiones
      if ([401, 403, 405, 429].includes(e?.data)) {
        consola.resultado('error', ruta, tiempo(), `WhatsApp lo rechazó (${e.data}): ${e.message}`)
        return terminar('error', frase('avisos.whatsappNoDejo'))
      }
      consola.resultado('error', ruta, tiempo(), 'error en el código')
      consola.error(`Error en ${ruta}`, e)
      // El motivo técnico solo lo ve el dueño
      const detalle = consola.limpiar(e?.message ?? e, 150)
      return terminar('error', frase('avisos.error', {}, esDueno ? frase('avisos.detalleParaDueno', { detalle }) : ''))
    }
  }
}
