import { textoCitado } from '../../utilidades/lectura.js'

const MAXIMO = 2048

export default {
  nombre: 'setdesc',
  alias: ['descripcion', 'setdescripcion'],
  emoji: '📝',
  descripcion: 'Cambia la descripción del grupo',
  uso: 'texto | quitar (o responde a un mensaje)',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ sock, chat, msg, texto, responder, fallar, frase }) {
    const nueva = texto || textoCitado(msg)
    if (!nueva) fallar(frase('grupo.queDescripcion'))
    if ([...nueva].length > MAXIMO) fallar(frase('grupo.descripcionLarga', { maximo: MAXIMO }))
    const quitar = /^quitar$/i.test(texto)
    await sock.groupUpdateDescription(chat, quitar ? undefined : nueva)
    await responder(frase(quitar ? 'grupo.sinDescripcion' : 'grupo.descripcion', { descripcion: nueva }), 'cambió la descripción')
  }
}
