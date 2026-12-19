import { partidaDe } from '../../nucleo/juegos.js'

export default {
  nombre: 'rendirse',
  alias: ['merindo'],
  emoji: '🏳️',
  descripcion: 'Termina la palabra secreta y muestra cuál era',

  async ejecutar({ chat, responder, fallar, frase }) {
    const partida = partidaDe(chat, 'palabra')
    if (!partida) fallar(frase('juegos.sinPartida'))
    partida.terminar()
    await responder(frase('juegos.rendicion', { secreta: partida.secreta.toUpperCase() }))
  }
}
