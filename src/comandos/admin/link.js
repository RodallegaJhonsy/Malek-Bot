export default {
  nombre: 'link',
  alias: ['enlace'],
  emoji: '🔗',
  descripcion: 'Muestra el enlace del grupo',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ sock, chat, responder, frase }) {
    const codigo = await sock.groupInviteCode(chat)
    if (!codigo) throw new Error('WhatsApp no devolvió el enlace')
    const texto = frase('grupo.link', { enlace: `https://chat.whatsapp.com/${codigo}` })
    await responder({ text: texto, linkPreview: null }, 'el enlace del grupo')
  }
}
