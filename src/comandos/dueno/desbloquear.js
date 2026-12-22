import { jidNormalizedUser } from 'baileys'
import { bloqueoDe, control, guardarControl } from '../../nucleo/control.js'
import { senalados } from './bloquear.js'

const ids = p => [p.id, p.lid, p.phoneNumber].filter(Boolean).map(jidNormalizedUser)

export default {
  nombre: 'desbloquear',
  alias: ['unblock'],
  emoji: '✅',
  descripcion: 'Devuelve el permiso de usar el bot. Sin nadie, muestra la lista',
  uso: '[@persona, número o puesto en la lista]',
  permiso: 'dueno',

  async ejecutar(ctx) {
    const { datos, frase, fallar, responder, ajustes } = ctx
    const { bloqueados } = control()
    const puesto = /^\d{1,2}$/.test(datos[0] ?? '') ? bloqueados[Number(datos[0]) - 1] : undefined
    const quitar = puesto ? [puesto] : (await senalados(ctx)).map(p => bloqueoDe(ids(p))).filter(Boolean)
    if (!quitar.length) {
      if (datos.length || ctx.msg.message?.extendedTextMessage?.contextInfo?.quotedMessage) fallar(frase('control.noBloqueado'))
      return responder(frase('control.lista', {
        lista: bloqueados.map((b, i) => `*${i + 1}.* ${b.nombre}`).join('\n') || frase('moderacion.nadie'),
        prefijo: ajustes.prefijo
      }))
    }
    for (const b of new Set(quitar)) bloqueados.splice(bloqueados.indexOf(b), 1)
    await guardarControl()
    await responder(frase('control.desbloqueado', { personas: [...new Set(quitar)].map(b => b.nombre).join(', ') }))
  }
}
