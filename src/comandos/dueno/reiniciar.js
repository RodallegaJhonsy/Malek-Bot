export default {
  nombre: 'reiniciar',
  emoji: '🔄',
  descripcion: 'Reinicia el bot',
  permiso: 'dueno',

  async ejecutar({ responder, frase, reiniciar }) {
    await responder(frase('reiniciar'))
    setTimeout(reiniciar, 2000) // la pausa deja salir el mensaje y la reacción
  }
}
