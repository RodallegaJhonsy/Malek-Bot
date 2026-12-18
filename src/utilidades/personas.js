import { extractMessageContent, getContentType, jidDecode, jidNormalizedUser } from 'baileys'
import { privado } from './ajustes.js'

const ids = p => [p.id, p.lid, p.phoneNumber].filter(Boolean).map(jidNormalizedUser)
const numeroDePersona = p => jidDecode(ids(p).find(id => id.endsWith('@s.whatsapp.net')))?.user

// El mensaje al que responde el comando: { stanzaId, participant, quotedMessage, mentionedJid }
export function contextoDe(msg) {
  const contenido = extractMessageContent(msg.message)
  return contenido?.[getContentType(contenido)]?.contextInfo ?? {}
}

// Personas del grupo señaladas en el comando: con @mención, con su número o respondiendo a su mensaje
export function buscarPersonas(participantes, msg, datos) {
  const { mentionedJid = [], participant, quotedMessage } = contextoDe(msg)
  const numeros = datos.filter(d => !d.startsWith('@')).map(d => d.replace(/\D/g, '')).filter(d => d.length >= 8)
  let buscados = mentionedJid.map(jidNormalizedUser)
  if (!buscados.length && !numeros.length && quotedMessage && participant) buscados = [jidNormalizedUser(participant)]
  return participantes.filter(p => ids(p).some(id => buscados.includes(id)) || numeros.includes(numeroDePersona(p)))
}

export const mismaPersona = (p, otrosIds) => {
  const otros = otrosIds.filter(Boolean).map(jidNormalizedUser)
  return ids(p).some(id => otros.includes(id))
}
export const esDuenoDelBot = p => privado.duenos.includes(numeroDePersona(p))

// WhatsApp cambia "@123" por el nombre si el mensaje lleva también la lista "mentions"
export const arroba = p => `@${jidDecode(p.id)?.user}`
