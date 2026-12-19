import { extractMessageContent, getContentType, isJidGroup, isPnUser, jidDecode, normalizeMessageContent } from 'baileys'

const tipos = {
  imageMessage: '📷 Foto',
  videoMessage: '🎬 Video',
  ptvMessage: '🎬 Video redondo',
  audioMessage: '🎤 Audio',
  stickerMessage: '🩵 Sticker',
  documentMessage: '📄 Archivo',
  contactMessage: '👤 Contacto',
  contactsArrayMessage: '👤 Contactos',
  locationMessage: '📍 Ubicación',
  liveLocationMessage: '📍 Ubicación en vivo',
  pollCreationMessage: '📊 Encuesta',
  pollCreationMessageV2: '📊 Encuesta',
  pollCreationMessageV3: '📊 Encuesta',
  eventMessage: '📅 Evento',
  groupInviteMessage: '🔗 Invitación a un grupo'
}

export function leerTexto(mensaje) {
  const c = normalizeMessageContent(mensaje)
  return (c?.conversation || c?.extendedTextMessage?.text || c?.imageMessage?.caption ||
    c?.videoMessage?.caption || c?.documentMessage?.caption || '').trim()
}

const reloj = s => (s ? ` ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '')

// Dato extra según el tipo: duración, nombre del archivo, pregunta de la encuesta...
function detalle(tipo, c) {
  if (tipo === 'audioMessage' || tipo === 'videoMessage' || tipo === 'ptvMessage') return reloj(c.seconds)
  if (tipo === 'documentMessage') return c.fileName ? ` ${c.fileName}` : ''
  if (tipo === 'contactMessage') return c.displayName ? ` ${c.displayName}` : ''
  if (tipo?.startsWith('pollCreation')) return c.name ? ` ${c.name}` : ''
  if (tipo === 'stickerMessage') return c.isAnimated ? ' animado' : ''
  return ''
}

// Resumen para la terminal. Devuelve '' en avisos internos de WhatsApp (reacciones, borrados...)
export function describir(mensaje) {
  const contenido = normalizeMessageContent(mensaje)
  const tipo = getContentType(contenido)
  const etiqueta = tipos[tipo] && tipos[tipo] + detalle(tipo, contenido[tipo])
  const texto = leerTexto(mensaje)
  return etiqueta && texto ? `${etiqueta}: ${texto}` : etiqueta || texto
}

export const esInvitacion = mensaje => getContentType(normalizeMessageContent(mensaje)) === 'groupInviteMessage'

// El mensaje al que están respondiendo, si hay uno
export function describirCitado(mensaje) {
  const contenido = extractMessageContent(mensaje)
  const citado = contenido?.[getContentType(contenido)]?.contextInfo?.quotedMessage
  return citado ? describir(citado) || 'un mensaje' : ''
}

// WhatsApp puede identificar a alguien con un LID (anónimo) en vez de su número.
// Esta función devuelve todos sus identificadores.
export function identidades(key) {
  const ids = isJidGroup(key.remoteJid) ? [key.participant, key.participantAlt] : [key.remoteJid, key.remoteJidAlt]
  return ids.filter(Boolean)
}

export function numeroDe(key) {
  return jidDecode(identidades(key).find(isPnUser))?.user
}

// El texto del mensaje al que están respondiendo
export function textoCitado(msg) {
  const contenido = extractMessageContent(msg.message)
  return leerTexto(contenido?.[getContentType(contenido)]?.contextInfo?.quotedMessage)
}
