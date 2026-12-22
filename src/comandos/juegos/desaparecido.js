import { setTimeout as esperar } from 'node:timers/promises'
import { exigirLibre, leerContenido, LETRAS, letraDe, mezclar, nivelPedido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'

const NIVELES = { facil: { cuantos: 8, memoria: 7 }, dificil: { cuantos: 14, memoria: 9 } }
const SEGUNDOS = 15
const enFilas = (lista, ancho) => lista.map((e, i) => e + ((i + 1) % ancho ? ' ' : '\n')).join('').trim()

export default {
  nombre: 'desaparecido',
  alias: ['desaparecio', 'memoria'],
  emoji: '🫥',
  descripcion: 'Memoriza los emojis y di cuál desapareció',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { sock, chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const nivel = nivelPedido(texto, 45)
    const { cuantos, memoria } = NIVELES[nivel]
    const emojis = await leerContenido('emojis')
    const falta = await sinRepetir(chat, 'desaparecido', emojis)
    const otros = mezclar(emojis.filter(e => e !== falta)).slice(0, cuantos - 1)
    const opciones = mezclar([falta, ...mezclar(emojis.filter(e => e !== falta && !otros.includes(e))).slice(0, 3)])
    const buena = LETRAS[opciones.indexOf(falta)]
    const ancho = cuantos > 8 ? 5 : 4
    let listo = false // mientras memorizan, las letras sueltas no cuentan

    await rondaRapida(ctx, {
      nivel,
      segundos: SEGUNDOS,
      unIntento: true,
      sueltas: t => listo && (!!letraDe(t) || opciones.includes(t.trim())),
      respuesta: `${buena}. ${falta}`,
      acierta: t => letraDe(t) === buena || t.trim() === falta,
      preguntar: async () => {
        const m = await responder(frase('juegos.desaparecido', {
          emojis: enFilas(mezclar([falta, ...otros]), ancho), segundos: memoria, nivel: frase(`juegos.niveles.${nivel}`)
        }), `emojis, desaparece ${falta}`)
        await esperar(memoria * 1000)
        // Se edita el mensaje para que nadie pueda subir a mirar
        await sock.sendMessage(chat, { text: frase('juegos.desaparecidoTapado'), edit: m.key })
        const pregunta = await sock.sendMessage(chat, { text: frase('juegos.desaparecidoPregunta', {
          emojis: enFilas(mezclar(otros), ancho), a: opciones[0], b: opciones[1], c: opciones[2], d: opciones[3], segundos: SEGUNDOS
        }) })
        listo = true
        return [pregunta]
      }
    })
  }
}
