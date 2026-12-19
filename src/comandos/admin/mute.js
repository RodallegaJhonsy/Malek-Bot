import { personasParaModerar, silenciar } from '../../nucleo/moderacion.js'
import { DIA, escribirDuracion, HORA, leerDuracion, MINUTO } from '../../utilidades/fechas.js'
import { arroba } from '../../utilidades/personas.js'

export default {
  nombre: 'mute',
  alias: ['silenciar', 'callar'],
  emoji: '🔇',
  descripcion: 'Silencia a alguien: el bot borra lo que escriba',
  uso: '@persona [10m | 2h | 1d]',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar(ctx) {
    const { chat, texto, responder, fallar, frase } = ctx
    const personas = await personasParaModerar(ctx)
    const duracion = leerDuracion(texto) ?? HORA
    if (duracion < MINUTO || duracion > 30 * DIA) fallar(frase('moderacion.malTiempo'))
    await silenciar(chat, personas, duracion)
    await responder({
      text: frase('moderacion.silenciado', { personas: personas.map(arroba).join(' '), tiempo: escribirDuracion(duracion) }),
      mentions: personas.map(p => p.id)
    })
  }
}
