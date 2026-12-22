import { setTimeout as esperar } from 'node:timers/promises'
import { estaApagado } from '../../nucleo/control.js'
import { escribirDuracion } from '../../utilidades/fechas.js'
import * as consola from '../../utilidades/consola.js'
import { textoCitado } from '../../utilidades/lectura.js'

const ACTIVO = { enviando: false }

export default {
  nombre: 'anuncio',
  alias: ['bc', 'broadcast', 'difundir'],
  emoji: '📢',
  descripcion: 'Envía un mensaje a todos los grupos donde está el bot',
  uso: '<mensaje>',
  permiso: 'dueno',

  async ejecutar({ sock, msg, chat, texto, frase, fallar, responder }) {
    const mensaje = (texto || textoCitado(msg) || '').trim()
    if (!mensaje) fallar(frase('control.anuncioVacio'))
    if (ACTIVO.enviando) fallar(frase('control.anuncioEnCurso'))
    const grupos = Object.keys(await sock.groupFetchAllParticipating()).filter(g => !estaApagado(g))
    if (!grupos.length) fallar(frase('control.sinGrupos'))
    await responder(frase('control.anuncioSale', { total: grupos.length, tiempo: escribirDuracion(Math.max(60_000, grupos.length * 3000)) }))

    // Va en segundo plano y despacio: muchos mensajes seguidos hacen que WhatsApp sospeche
    ACTIVO.enviando = true
    void (async () => {
      let bien = 0
      for (const g of grupos) {
        try {
          await sock.sendMessage(g, { text: frase('control.anuncio', { mensaje }) })
          bien++
        } catch (e) {
          consola.aviso(`El anuncio no llegó a ${g}: ${e.message}`)
        }
        await esperar(2000 + Math.random() * 2000)
      }
      consola.info(`📢 Anuncio enviado a ${bien} de ${grupos.length} grupos`)
      await sock.sendMessage(chat, { text: frase('control.anuncioListo', { bien, total: grupos.length }) }, { quoted: msg }).catch(() => {})
    })().finally(() => { ACTIVO.enviando = false })
  }
}
