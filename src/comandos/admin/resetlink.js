export default {
  nombre: 'resetlink',
  alias: ['revocar'],
  emoji: '♻️',
  descripcion: 'Anula el enlace y crea uno nuevo',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ sock, chat, responder, frase }) {
    const codigo = await sock.groupRevokeInvite(chat)
    if (!codigo) throw new Error('WhatsApp no devolvió el enlace')
    const texto = frase('grupo.linkNuevo', { enlace: `https://chat.whatsapp.com/${codigo}` })
    await responder({ text: texto, linkPreview: null }, 'el enlace del grupo')
  }
}
