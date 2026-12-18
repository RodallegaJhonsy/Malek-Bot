import { jidDecode } from 'baileys'
import { ajustes } from '../utilidades/ajustes.js'
import * as consola from '../utilidades/consola.js'
import { grupos } from './grupos.js'

const acciones = {
  add: '➕ Entró',
  remove: '➖ Salió',
  promote: '⬆️ Ahora es admin',
  demote: '⬇️ Ya no es admin'
}

// WhatsApp no manda el nombre en estos avisos: se usan las últimas cifras del número
function quien(p) {
  const numero = jidDecode(p.phoneNumber ?? (p.id?.endsWith('@s.whatsapp.net') ? p.id : undefined))?.user
  return p.notify || p.name || (numero ? `·${numero.slice(-4)}` : 'alguien')
}

// Muestra en la terminal lo que pasa en los grupos
export function avisarEventos(sock) {
  const mostrar = async (id, texto) => {
    if (ajustes.mostrarEnTerminal === 'comandos') return
    consola.eventoDeGrupo({ ...(await grupos.ficha(sock, id)), texto })
  }
  const seguro = p => void p.catch(e => consola.error('Error con un aviso de grupo', e))

  sock.ev.on('group-participants.update', ({ id, participants, action }) => {
    if (acciones[action]) seguro(mostrar(id, `${acciones[action]}: ${participants.map(quien).join(', ')}`))
  })
  sock.ev.on('groups.update', lista => {
    for (const g of lista) if (g.id && g.subject) seguro(mostrar(g.id, `✏️ Nuevo nombre: ${g.subject}`))
  })
}
