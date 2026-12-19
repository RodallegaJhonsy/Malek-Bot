import { rendirse } from '../../nucleo/juegos.js'

export default {
  nombre: 'rendirse',
  alias: ['merindo', 'abandonar'],
  emoji: '🏳️',
  descripcion: 'Termina la partida en curso y muestra la respuesta',

  async ejecutar(ctx) {
    const final = await rendirse(ctx)
    if (!final) ctx.fallar(ctx.frase('juegos.sinPartida'))
    await ctx.responder(final)
  }
}
