import makeWASocket, { Browsers, DisconnectReason, jidDecode, useMultiFileAuthState } from 'baileys'
import pino from 'pino'
import { ajustes, privado } from '../utilidades/ajustes.js'
import * as consola from '../utilidades/consola.js'
import { rutas } from '../utilidades/rutas.js'
import { iniciarAgenda } from './agenda.js'
import { avisarEventos } from './eventos.js'
import { grupos } from './grupos.js'

// bot.sh no reinicia el bot si termina con este código: hace falta que actúes tú
export const REQUIERE_ATENCION = 78
// Con este código, quien encendió el bot lo vuelve a encender enseguida
export const REINICIAR = 75
const MAX_SIN_CONEXION_MS = 5 * 60_000

const problemas = {
  [DisconnectReason.loggedOut]: 'WhatsApp cerró la sesión. Ejecuta bash bot.sh desvincular y luego bash bot.sh vincular',
  [DisconnectReason.connectionReplaced]: 'Otra copia del bot usa esta misma sesión. Apaga una de las dos.',
  [DisconnectReason.forbidden]: 'WhatsApp rechazó la cuenta. Ábrela en el teléfono para ver si tiene una restricción.',
  [DisconnectReason.multideviceMismatch]: 'WhatsApp rechazó la cuenta. Actualiza WhatsApp en el teléfono del bot.'
}

export async function conectar({ vincular, crearManejador }) {
  const { state, saveCreds } = await useMultiFileAuthState(rutas.sesion)
  const vinculado = !!state.creds.account && !!state.creds.me
  if (!vincular && !vinculado) {
    consola.error('No hay un WhatsApp vinculado. Ejecuta bash bot.sh vincular')
    process.exit(REQUIERE_ATENCION)
  }
  if (vincular && vinculado) {
    consola.bien('Ya hay un WhatsApp vinculado.')
    process.exit(0)
  }

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: process.env.NIVEL_LOG || 'silent' }),
    browser: Browsers.ubuntu('Chrome'),
    autoConnect: false, // Baileys reconecta solo; abajo se vigila que de verdad lo consiga
    syncFullHistory: false,
    shouldSyncHistoryMessage: () => false,
    markOnlineOnConnect: false, // así el teléfono sigue recibiendo notificaciones
    cachedGroupMetadata: async id => grupos.enMemoria(id)
  })
  grupos.escucharCambios(sock.ev)

  let guardado = Promise.resolve()
  let saliendo = false
  async function salir(codigo) {
    if (saliendo) return
    saliendo = true
    setTimeout(() => process.exit(codigo), 8000).unref()
    await sock.destroy().catch(() => {})
    await guardado
    process.exit(codigo)
  }

  sock.ev.on('creds.update', () => {
    guardado = guardado.then(saveCreds).catch(e => consola.error('No se pudo guardar la sesión', e))
  })

  let conectado = false
  let ultimaConexion = Date.now()
  let codigoPedido = false

  async function pedirCodigo() {
    try {
      const codigo = await sock.requestPairingCode(privado.numeroBot)
      console.log(`\n   CÓDIGO:  ${codigo.slice(0, 4)}-${codigo.slice(4)}\n`)
      console.log('En el WhatsApp del bot: Dispositivos vinculados >')
      console.log('Vincular un dispositivo > Vincular con número de teléfono.\n')
    } catch (e) {
      consola.error(`WhatsApp rechazó la solicitud: ${e.message}`)
      consola.aviso('Revisa el número en .env y espera unos minutos antes de reintentar.')
      await salir(1)
    }
  }

  sock.ev.on('connection.update', async ({ connection, qr, lastDisconnect }) => {
    if (qr && vincular && !codigoPedido) {
      codigoPedido = true
      await pedirCodigo()
    }
    if (connection === 'open') {
      conectado = true
      const numero = jidDecode(sock.user?.id)?.user ?? ''
      consola.bien(`Conectado a WhatsApp con el número ·${numero.slice(-4)}`)
      if (vincular) {
        consola.info('Sincronizando, espera 20 segundos...')
        setTimeout(() => salir(0), 20_000)
      } else {
        const lista = Object.values(await sock.groupFetchAllParticipating().catch(() => ({})))
        for (const g of lista) grupos.recordar(g)
        consola.info(`Estoy en ${lista.length} ${lista.length === 1 ? 'grupo' : 'grupos'}${lista.length ? `: ${lista.map(g => consola.limpiar(g.subject, 25)).slice(0, 8).join(', ')}` : ''}`)
        consola.info(`Esperando mensajes. Escribe ${ajustes.prefijo}menu en un grupo`)
      }
    }
    if (connection === 'close' && !saliendo) {
      if (conectado) ultimaConexion = Date.now()
      conectado = false
      const causa = lastDisconnect?.error?.output?.statusCode
      if (problemas[causa]) {
        consola.error(problemas[causa])
        await salir(REQUIERE_ATENCION)
      } else if (causa !== DisconnectReason.restartRequired) {
        consola.aviso(`Sin conexión (código ${causa ?? '?'}). Reintentando...`)
      }
    }
  })

  if (!vincular) {
    avisarEventos(sock)
    iniciarAgenda(sock, () => conectado && !saliendo)
  }
  const manejar = crearManejador(sock, { reiniciar: () => salir(REINICIAR) })
  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (vincular || type !== 'notify') return // "append": mensajes viejos o enviados por el propio bot
    for (const m of messages) void manejar(m).catch(e => consola.error('Error con un mensaje', e))
  })

  setInterval(() => {
    if (!vincular && !conectado && Date.now() - ultimaConexion > MAX_SIN_CONEXION_MS) {
      consola.error('Más de 5 minutos sin conexión. Reinicio.')
      void salir(1)
    }
  }, 30_000)
  process.on('SIGINT', () => void salir(0))
  process.on('SIGTERM', () => void salir(0))

  // Solo falla cuando Baileys ya no va a reintentar
  sock.connect().catch(async e => {
    if (saliendo) return
    consola.error(`${vincular ? 'No se completó la vinculación, vuelve a intentarlo' : 'No se pudo conectar'}: ${e.message}`)
    await salir(1)
  })

  return { reiniciar: () => salir(REINICIAR) }
}
