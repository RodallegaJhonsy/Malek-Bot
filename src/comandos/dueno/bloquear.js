import { jidDecode, jidNormalizedUser } from 'baileys'
import { bloqueoDe, control, guardarControl } from '../../nucleo/control.js'
import { buscarFicha } from '../../nucleo/progreso.js'
import { buscarPersonas, esDuenoDelBot, mismaPersona } from '../../utilidades/personas.js'

const ids = p => [p.id, p.lid, p.phoneNumber].filter(Boolean).map(jidNormalizedUser)

// Personas señaladas: en un grupo con @mención o respondiendo; en cualquier lado con su número
export async function senalados({ msg, datos, esGrupo, datosGrupo }) {
  const gente = esGrupo ? (await datosGrupo())?.participants ?? [] : []
  const encontradas = buscarPersonas(gente, msg, datos)
  // Un número puede venir con espacios: +57 300 555 1234
  const escrito = datos.filter(d => !d.startsWith('@')).join('').replace(/\D/g, '')
  const numeros = (encontradas.length || escrito.length < 8 ? [] : [escrito])
  return [...encontradas, ...numeros.map(n => ({ id: `${n}@s.whatsapp.net` }))]
}

export default {
  nombre: 'bloquear',
  alias: ['block'],
  emoji: '⛔',
  descripcion: 'Alguien deja de poder usar el bot en todos los grupos',
  uso: '<@persona o número>',
  permiso: 'dueno',

  async ejecutar(ctx) {
    const { chat, frase, fallar, responder, idsDelBot } = ctx
    const personas = await senalados(ctx)
    if (!personas.length) fallar(frase('control.aQuien', { comando: 'bloquear', prefijo: ctx.ajustes.prefijo }))
    const nuevos = []
    for (const p of personas) {
      if (esDuenoDelBot(p) || mismaPersona(p, ctx.ids)) fallar(frase('control.noAlDueno'))
      if (mismaPersona(p, idsDelBot)) fallar(frase('control.noAlBot'))
      if (bloqueoDe(ids(p))) continue
      const nombre = buscarFicha(chat, ids(p))?.nombre ?? `+${jidDecode(p.phoneNumber ?? p.id)?.user}`
      control().bloqueados.push({ ids: ids(p), nombre, desde: Date.now() })
      nuevos.push(p)
    }
    if (!nuevos.length) fallar(frase('control.yaBloqueado'))
    await guardarControl()
    await responder({
      text: frase('control.bloqueado', { personas: nuevos.map(p => `@${jidDecode(p.id)?.user}`).join(', ') }),
      mentions: nuevos.map(p => p.id)
    })
  }
}
