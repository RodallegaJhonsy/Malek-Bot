import { advertir, buscarFicha, guardarReglas, idsDe, MAX_AVISOS, personasParaModerar, quitarFicha, reglasDe } from '../../nucleo/moderacion.js'
import { arroba } from '../../utilidades/personas.js'

export default {
  nombre: 'warn',
  alias: ['advertir', 'warning'],
  emoji: '⚠️',
  descripcion: 'Advierte a alguien; con 3 sale del grupo',
  uso: '@persona [motivo | quitar]',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar(ctx) {
    const { sock, chat, datos, texto, responder, fallar, frase } = ctx
    const reglas = reglasDe(chat)
    if (/^lista$/i.test(texto)) {
      const lista = reglas.avisos.map(a => `▫️ ${a.nombre}: *${a.van}* de ${MAX_AVISOS}`).join('\n')
      return responder(frase('moderacion.avisosLista', { lista: lista || frase('moderacion.nadie') }), `${reglas.avisos.length} personas con avisos`)
    }
    const [persona] = await personasParaModerar(ctx, 1)
    // El motivo es lo que queda al quitar la @mención o el número
    const motivo = datos.filter(d => !d.startsWith('@') && !/^\+?\d{8,}$/.test(d)).join(' ').slice(0, 150)
    if (/^quitar$/i.test(motivo)) {
      const ficha = buscarFicha(reglas.avisos, idsDe(persona))
      if (!ficha) fallar(frase('moderacion.sinAvisos'))
      quitarFicha(reglas.avisos, ficha)
      await guardarReglas()
      return responder({ text: frase('moderacion.avisosQuitados', { persona: arroba(persona) }), mentions: [persona.id] })
    }
    await responder(await advertir(sock, chat, persona, motivo || frase('moderacion.sinMotivo')))
  }
}
