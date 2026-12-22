import { control, estaApagado, guardarControl } from '../../nucleo/control.js'

export default {
  nombre: 'bot',
  emoji: '🔌',
  descripcion: 'Apaga o enciende el bot en este grupo, sin sacarlo',
  uso: '<on|off>',
  permiso: 'dueno',
  soloGrupo: true,

  async ejecutar({ chat, datos, frase, responder, ajustes, fallar }) {
    const pedido = datos[0]?.toLowerCase()
    const encender = ['on', 'encender', 'prender'].includes(pedido)
    const apagar = ['off', 'apagar'].includes(pedido)
    if (!encender && !apagar) {
      return responder(frase('control.botEstado', { estado: frase(estaApagado(chat) ? 'moderacion.apagado' : 'moderacion.encendido'), prefijo: ajustes.prefijo }))
    }
    if (encender === !estaApagado(chat)) fallar(frase(encender ? 'control.yaEncendido' : 'control.yaApagado'))
    const { apagados } = control()
    if (apagar) apagados.push(chat)
    else apagados.splice(apagados.indexOf(chat), 1)
    await guardarControl()
    await responder(frase(apagar ? 'control.apagado' : 'control.encendido'))
  }
}
