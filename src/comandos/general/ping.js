export default {
  nombre: 'ping',
  emoji: '🏓',
  descripcion: 'Mira si el bot está despierto',

  async ejecutar({ responder, frase }) {
    const min = Math.floor(process.uptime() / 60)
    const tiempo = `${Math.floor(min / 1440)}d ${Math.floor((min % 1440) / 60)}h ${min % 60}m`
    await responder(frase('ping', { tiempo, ram: Math.round(process.memoryUsage().rss / 1024 / 1024) }))
  }
}
