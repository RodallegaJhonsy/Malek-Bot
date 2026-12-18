import { getContentType, isJidGroup, isPnUser, jidDecode, normalizeMessageContent } from 'baileys'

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
  eventMessage: '📅 Evento'
}

export function leerTexto(mensaje) {
  const c = normalizeMessageContent(mensaje)
  return (c?.conversation || c?.extendedTextMessage?.text || c?.imageMessage?.caption ||
    c?.videoMessage?.caption || c?.documentMessage?.caption || '').trim()
}

// Resumen para la terminal. Devuelve '' en avisos internos de WhatsApp (reacciones, borrados...)
export function describir(mensaje) {
  const etiqueta = tipos[getContentType(normalizeMessageContent(mensaje))]
  const texto = leerTexto(mensaje)
  return etiqueta && texto ? `${etiqueta}: ${texto}` : etiqueta || texto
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
