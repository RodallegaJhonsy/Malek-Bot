export default {
  nombre: 'open',
  alias: ['abrir'],
  emoji: '🔓',
  descripcion: 'Todos pueden escribir',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ sock, chat, responder, fallar, frase, datosGrupo }) {
    const g = await datosGrupo()
    if (!g.announce) fallar(frase('grupo.yaAbierto'))
    await sock.groupSettingUpdate(chat, 'not_announcement')
    await responder(frase('grupo.abierto'))
  }
}
