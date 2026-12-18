import { jidNormalizedUser } from 'baileys'

const DURACION_MS = 10 * 60_000
const guardados = new Map()

// Guarda los datos de cada grupo para no preguntarle a WhatsApp en cada mensaje
export const grupos = {
  enMemoria(id) {
    const g = guardados.get(id)
    return g && Date.now() - g.fecha < DURACION_MS ? g.datos : undefined
  },
  recordar(datos, id = datos.id) {
    guardados.set(id, { datos, fecha: Date.now() })
  },
  olvidar(id) {
    guardados.delete(id)
  },
  async datos(sock, id) {
    const datos = this.enMemoria(id) ?? (await sock.groupMetadata(id))
    if (guardados.get(id)?.datos !== datos) this.recordar(datos, id)
    return datos
  },
  // Para la terminal: nunca falla, aunque WhatsApp no responda
  async ficha(sock, id) {
    const datos = await this.datos(sock, id).catch(() => undefined)
    return { idChat: id, esGrupo: true, chat: datos?.subject || 'Grupo', personas: datos?.participants.length }
  },
  async esAdmin(sock, id, identidades) {
    const ids = identidades.map(jidNormalizedUser)
    const { participants } = await this.datos(sock, id)
    return participants.some(p => p.admin && [p.id, p.lid, p.phoneNumber].some(x => x && ids.includes(jidNormalizedUser(x))))
  },
  escucharCambios(ev) {
    ev.on('groups.update', lista => lista.forEach(g => guardados.delete(g.id)))
    ev.on('group-participants.update', g => guardados.delete(g.id))
    ev.on('connection.update', ({ connection }) => connection === 'open' && guardados.clear())
  }
}
