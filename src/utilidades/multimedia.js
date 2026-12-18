import { downloadMediaMessage, extractMessageContent, getContentType } from 'baileys'
import pino from 'pino'
import { Problema } from './problema.js'

const silencio = pino({ level: 'silent' })
const PESO_MAXIMO = 20 * 1024 * 1024
const TIPOS = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage']

// WhatsApp envuelve unos mensajes dentro de otros (temporales, de ver una vez...)
function vieneEnUnaVez(mensaje) {
  for (let m = mensaje; m; m = Object.values(m).find(v => v?.message)?.message) {
    if (Object.keys(m).some(k => k.startsWith('viewOnce'))) return true
  }
  return false
}

// Busca una foto, video, audio, sticker o archivo en el mensaje o, si no hay, en el mensaje al que responde.
// Devuelve { tipo, info, unaVez, mensaje } o undefined.
export function buscarMedio(msg) {
  const mirar = mensaje => {
    const contenido = extractMessageContent(mensaje.message)
    const tipo = getContentType(contenido)
    const info = contenido?.[tipo]
    if (!TIPOS.includes(tipo)) return
    const unaVez = !!info.viewOnce || vieneEnUnaVez(mensaje.message)
    return { tipo: tipo.replace('Message', ''), info, unaVez, mensaje }
  }
  const propio = mirar(msg)
  if (propio) return propio
  const contenido = extractMessageContent(msg.message)
  const cita = contenido?.[getContentType(contenido)]?.contextInfo
  if (!cita?.quotedMessage) return
  return mirar({
    key: { remoteJid: msg.key.remoteJid, id: cita.stanzaId, participant: cita.participant },
    message: cita.quotedMessage
  })
}

export async function descargar(sock, medio, pesoMaximo = PESO_MAXIMO) {
  if (medio.unaVez) throw new Problema('archivos.unaVez')
  if (Number(medio.info.fileLength ?? 0) > pesoMaximo) throw new Problema('archivos.muyPesado')
  try {
    return await downloadMediaMessage(medio.mensaje, 'buffer', {}, { logger: silencio, reuploadRequest: sock.updateMediaMessage })
  } catch (e) {
    if (e?.output?.statusCode || e?.status) throw new Problema('archivos.noDescarga')
    throw e
  }
}
