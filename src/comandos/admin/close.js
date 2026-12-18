export default {
  nombre: 'close',
  alias: ['cerrar'],
  emoji: '🔒',
  descripcion: 'Solo los admins pueden escribir',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ sock, chat, responder, fallar, frase, datosGrupo }) {
    const g = await datosGrupo()
    if (g.announce) fallar(frase('grupo.yaCerrado'))
    await sock.groupSettingUpdate(chat, 'announcement')
    await responder(frase('grupo.cerrado'))
  }
}
