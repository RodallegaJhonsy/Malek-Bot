import { isJidBroadcast, isJidGroup, isJidNewsletter, jidNormalizedUser } from 'baileys'
import { ajustes, privado } from '../utilidades/ajustes.js'
import * as consola from '../utilidades/consola.js'
import { frase as fraseBase } from '../utilidades/frases.js'
import { describir, identidades, leerTexto, numeroDe } from '../utilidades/lectura.js'
import { comandos } from './comandos.js'
import { grupos } from './grupos.js'

class Fallo extends Error {} // error esperado: su texto se le muestra a la persona
class Demora extends Error {}

const usoDe = c => `${ajustes.prefijo}${c.nombre}${c.uso ? ` ${c.uso}` : ''}`

function conLimite(promesa, segundos) {
  let reloj
  const limite = new Promise((_, no) => { reloj = setTimeout(() => no(new Demora()), segundos * 1000) })
  return Promise.race([promesa, limite]).finally(() => clearTimeout(reloj))
}

export function crearManejador(sock) {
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
    const [nombre = '', ...datos] = texto.startsWith(ajustes.prefijo)
      ? texto.slice(ajustes.prefijo.length).trim().split(/\s+/)
      : []
    // Evita confundir "!!!" o "!?" con un comando
    const pareceComando = /^[\p{L}\p{N}]/u.test(nombre)

    // ── Terminal ──
    const ver = ajustes.mostrarEnTerminal
    if (pareceComando || ver === 'todos' || (ver === 'grupos' && esGrupo)) {
      const nombreChat = esGrupo ? await grupos.nombre(sock, chat) : 'Privado'
      consola.mensaje({ idChat: chat, chat: nombreChat, esGrupo, autor: usuario, texto: contenido, esComando: pareceComando })
    }
    if (!pareceComando) return
    if (ajustes.soloEnGrupos && !esGrupo && !esDueno) return

    // ── Herramientas para responder ──
    const comando = comandos.buscar(nombre)
    const frase = (ruta, variables) =>
      fraseBase(ruta, { bot: ajustes.nombreBot, prefijo: ajustes.prefijo, usuario, comando: comando?.nombre ?? nombre, ...variables })
    const responder = c => {
      const listo = typeof c === 'string' ? { text: c } : c
      return listo.text === '' ? undefined : sock.sendMessage(chat, listo, { quoted: msg })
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

    const ritmo = controlarRitmo(key.fromMe ? 'yo' : jidNormalizedUser(key.participant || chat))
    if (ritmo === false) return
    if (ritmo === 'avisar') return reaccionar('espera')
    if (!comando) return terminar('noExiste', frase('avisos.noExiste'))

    // ── Reglas y ejecución ──
    const inicio = Date.now()
    const tiempo = () => `${((Date.now() - inicio) / 1000).toFixed(1)}s`
    const negar = aviso => {
      consola.resultado('sinPermiso', comando.nombre, 'sin permiso')
      return terminar('sinPermiso', frase(`avisos.${aviso}`))
    }
    try {
      if (comando.permiso === 'dueno' && !esDueno) return await negar('soloDueno')
      if ((comando.soloGrupo || comando.permiso === 'admin') && !esGrupo) return await negar('soloGrupo')
      if (comando.permiso === 'admin' && !esDueno && !(await grupos.esAdmin(sock, chat, identidades(key)))) {
        return await negar('soloAdmin')
      }
      if (datos.length < comando.minimoDatos) {
        consola.resultado('datos', comando.nombre, 'faltaron datos')
        return await terminar('error', frase('avisos.faltanDatos', { uso: usoDe(comando) }))
      }

      await reaccionar('cargando')
      const contexto = {
        sock, msg, chat, usuario, numero, datos, esGrupo, esDueno, comandos, ajustes, frase, responder, usoDe,
        texto: texto.slice(ajustes.prefijo.length).trim().slice(nombre.length).trim(),
        datosGrupo: () => (esGrupo ? grupos.datos(sock, chat) : undefined),
        fallar: motivo => { throw new Fallo(motivo) }
      }
      await conLimite(Promise.resolve(comando.ejecutar(contexto)), ajustes.segundosMaximosPorComando)
      await reaccionar('exito')
      consola.resultado('exito', comando.nombre, tiempo())
    } catch (e) {
      if (e instanceof Fallo) {
        consola.resultado('error', comando.nombre, e.message)
        return terminar('error', e.message)
      }
      consola.resultado('error', comando.nombre, tiempo())
      if (e instanceof Demora) return terminar('error', frase('avisos.tardoMucho'))
      consola.error(`Error en ${comando.categoria}/${comando.nombre}`, e)
      return terminar('error', frase('avisos.error'))
    }
  }
}
