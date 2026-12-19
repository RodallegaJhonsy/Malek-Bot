import { guardarReglas, reglasDe } from '../../nucleo/moderacion.js'

export default {
  nombre: 'antispam',
  alias: ['antiflood'],
  emoji: '🚨',
  descripcion: 'Silencia 5 minutos a quien llene el chat',
  uso: '[on | off]',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ chat, texto, responder, fallar, frase }) {
    const reglas = reglasDe(chat)
    if (texto) {
      if (!/^(on|off)$/i.test(texto)) fallar(frase('moderacion.antispamUso'))
      reglas.antispam = texto.toLowerCase() === 'on'
      await guardarReglas()
    }
    await responder(frase('moderacion.antispam', { estado: frase(reglas.antispam ? 'moderacion.encendido' : 'moderacion.apagado') }))
  }
}
