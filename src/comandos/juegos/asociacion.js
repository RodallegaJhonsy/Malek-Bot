import { abrirPartida, crearMarcador, exigirCupo, leerContenido, sinRepetir } from '../../nucleo/juegos.js'
import { premiarPodio } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { preguntarIA } from '../../utilidades/ia.js'
import { Problema } from '../../utilidades/problema.js'
import { sinTildes } from '../../utilidades/textos.js'

// Cada palabra da menos tiempo que la anterior, hasta un mínimo
const tiempoPara = cuantas => Math.max(12, 30 - cuantas)
const DUDAS = 3 // cada duda gasta una consulta de Gemini
const MAXIMO = 60
// Lo que se escribe en un chat sin estar jugando
const CHARLA = new Set('jaja jajaja jajajaja jeje hola ola chao que como cual quien ok okay vale dale listo bien mal no nop nel si sip pues ah oh uy ey epa eso esa ese este esta yo tu el ella ya xd lol wtf bueno buena gracias igual también tambien nada todo aja ajá mano bro parce marica hpta gonorrea bot juego espera esperen'.split(' ').map(sinTildes))
const DUDA = /^(duda|dudo|reto|no tiene que ver)[.!?]*$/i
// "Gatos" y "gato" cuentan como la misma
const base = t => sinTildes(t).replace(/(?<=[aeiou])s$/, '')
const esPalabra = t => /^[a-zñ]{2,20}$/.test(sinTildes(t)) && !CHARLA.has(sinTildes(t)) && !/^(ja|je|ji|ha)+j?$/.test(sinTildes(t))

const juzgar = (a, b) => preguntarIA({
  instrucciones: 'Eres juez de un juego de asociación de palabras en español entre amigos de Colombia. Recibes dos palabras. Di si la segunda existe y se relaciona de forma razonable con la primera: por tema, uso, lugar, sonido, causa, categoría, refrán o cultura popular. Sé flexible, pero rechaza palabras inventadas o sin relación clara. Explica el motivo en una frase corta, amable y en español.',
  texto: `Primera: ${a}\nSegunda: ${b}`,
  esquema: {
    type: 'object',
    properties: { relacionadas: { type: 'boolean' }, motivo: { type: 'string' } },
    required: ['relacionadas', 'motivo']
  }
})

export default {
  nombre: 'asociacion',
  alias: ['cadena', 'asociar'],
  emoji: '💭',
  descripcion: 'Digan palabras relacionadas sin repetir',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirCupo(chat, 'grupo')
    const primera = await sinRepetir(chat, 'asociacion', (await leerContenido('definiciones')).map(d => d.palabra))
    const marcador = crearMarcador()
    const cadena = [{ palabra: primera }]
    const usadas = new Set([base(primera)])
    let dudas = DUDAS

    const final = async () => {
      const datos = { usuario: marcador.lider(), total: cadena.length - 1, podio: marcador.podio(), ultima: cadena.at(-1).palabra, premio: await premiarPodio(ctx, marcador, 'asociacion', { minimo: 2 }) }
      return frase(`juegos.${!datos.podio ? 'asociacionNadie' : datos.usuario ? 'asociacionGano' : 'asociacionEmpate'}`, datos)
    }

    async function dudar(r) {
      const [anterior, ultima] = cadena.slice(-2)
      if (!ultima || ultima.revisada) return r.reaccionar('repetido')
      if (!dudas) return r.responder(frase('juegos.asociacionSinDudas'))
      partida.renovar(90) // el reloj no corre mientras la IA piensa
      await r.reaccionar('cargando')
      let fallo
      try {
        fallo = await juzgar(anterior.palabra, ultima.palabra)
        if (typeof fallo?.relacionadas !== 'boolean') throw new Problema('ia.noDisponible')
        dudas--
      } catch (e) {
        if (!(e instanceof Problema)) consola.error('No se pudo revisar una palabra', e)
        partida.renovar(tiempoPara(cadena.length))
        return r.responder(frase('juegos.asociacionSinJuez', { ultima: ultima.palabra, segundos: tiempoPara(cadena.length) }))
      }
      ultima.revisada = true
      if (!fallo.relacionadas) {
        cadena.pop()
        marcador.sumar(ultima, -1)
        marcador.sumar(r)
      }
      partida.renovar(tiempoPara(cadena.length))
      partida.escuchar(await r.responder(frase(`juegos.${fallo.relacionadas ? 'asociacionVale' : 'asociacionNoVale'}`, {
        palabra: ultima.palabra, anterior: anterior.palabra, actual: cadena.at(-1).palabra,
        motivo: String(fallo.motivo ?? '').replace(/[*_~`\n]/g, ' ').slice(0, 200), quedan: dudas, segundos: tiempoPara(cadena.length)
      })))
    }

    const partida = abrirPartida(chat, 'grupo', {
      segundos: 45,
      sueltas: t => esPalabra(t) || DUDA.test(t.trim()),
      rendir: final,
      alVencer: async () => sock.sendMessage(chat, { text: await final() }),
      async alResponder(r) {
        if (DUDA.test(r.texto.trim())) return dudar(r)
        if (!esPalabra(r.texto)) return
        if (r.autor === cadena.at(-1).autor) return r.reaccionar('espera') // no vale jugar dos veces seguidas
        if (usadas.has(base(r.texto))) return r.reaccionar('repetido')
        usadas.add(base(r.texto))
        cadena.push({ palabra: r.texto.trim().toLowerCase(), autor: r.autor, usuario: r.usuario, ids: r.ids })
        marcador.sumar(r)
        partida.renovar(tiempoPara(cadena.length))
        await r.reaccionar('exito')
        if (cadena.length > MAXIMO) {
          partida.terminar()
          await sock.sendMessage(chat, { text: await final() })
        }
      }
    })
    try {
      partida.escuchar(await responder(frase('juegos.asociacion', { palabra: primera.toUpperCase(), dudas })))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
