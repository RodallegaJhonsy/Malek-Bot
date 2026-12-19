import { buscarFicha, guardarReglas, idsDe, nombreDe, personasParaModerar, reglasDe, sacar } from '../../nucleo/moderacion.js'
import { privado } from '../../utilidades/ajustes.js'
import { arroba, buscarPersonas } from '../../utilidades/personas.js'

export default {
  nombre: 'ban',
  alias: ['vetar', 'banear'],
  emoji: '⛔',
  descripcion: 'Saca a alguien y no lo deja volver',
  uso: '@persona | número',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar(ctx) {
    const { sock, chat, msg, datos, responder, fallar, frase, datosGrupo, usuario } = ctx
    const { vetados } = reglasDe(chat)
    const vetar = ids => {
      if (buscarFicha(vetados, ids)) return false
      vetados.push({ ids, nombre: nombreDe(ids), por: usuario, fecha: Date.now() })
      return true
    }
    // Con el número también se puede vetar a alguien que no está en el grupo
    const { participants } = await datosGrupo()
    const numero = datos.map(d => d.replace(/\D/g, '')).find((n, i) => /^\+?\d{10,15}$/.test(datos[i]))
    if (numero && !buscarPersonas(participants, msg, datos).length) {
      if (privado.duenos.includes(numero)) fallar(frase('grupo.noAlDueno'))
      if (!vetar([`${numero}@s.whatsapp.net`])) fallar(frase('moderacion.yaVetado'))
      await guardarReglas()
      return responder(frase('moderacion.vetadoNumero', { numero: numero.slice(-4) }))
    }

    const personas = await personasParaModerar(ctx)
    // Primero se anota: si alguien vuelve a entrar enseguida, ya está en la lista
    const nuevos = personas.filter(p => vetar(idsDe(p)))
    await guardarReglas()
    const fuera = await sacar(sock, chat, personas).catch(e => {
      for (const p of nuevos) vetados.splice(vetados.indexOf(buscarFicha(vetados, idsDe(p))), 1)
      return guardarReglas().then(() => { throw e })
    })
    if (!fuera.length) fallar(frase('moderacion.vetadoNoSalio'))
    await responder({
      text: frase('moderacion.vetado', { personas: fuera.map(arroba).join(' ') }), mentions: fuera.map(p => p.id)
    }, `salieron ${fuera.length} de ${personas.length}`)
  }
}
