export default {
  nombre: 'reiniciar',
  emoji: '🔄',
  descripcion: 'Reinicia el bot',
  permiso: 'dueno',

  async ejecutar({ responder, frase }) {
    await responder(frase('reiniciar'))
    // bot.sh lo vuelve a encender. La pausa deja salir el mensaje y la reacción.
    setTimeout(() => process.kill(process.pid, 'SIGTERM'), 2500)
  }
}
