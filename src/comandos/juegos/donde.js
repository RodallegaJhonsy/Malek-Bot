import { exigirLibre, leerContenido, LETRAS, letraDe, mezclar, nivelPedido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { traerFoto } from '../../utilidades/fotos.js'
import { acierta } from '../../utilidades/textos.js'

const SEGUNDOS = { facil: 20, dificil: 40 }

export default {
  nombre: 'donde',
  alias: ['georeto', 'dondees'],
  emoji: '📸',
  descripcion: 'Reconoce el lugar de la foto',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { sock, chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const lugares = await leerContenido('fotos')
    const nivel = nivelPedido(texto, 65)
    // Si una foto no está disponible, prueba con otra
    let lugar, foto
    for (let intento = 1; !foto; intento++) {
      lugar = await sinRepetir(chat, 'donde', lugares, l => l.archivo)
      foto = await traerFoto(lugar.archivo).catch(e => { if (intento === 3) throw e })
    }
    exigirLibre(chat) // alguien pudo empezar otro juego mientras bajaba la foto
    const nombre = l => `${l.lugar} (${l.donde})`
    const otros = lugares.filter(l => l.lugar !== lugar.lugar)
    const opciones = mezclar([lugar, ...mezclar(otros.filter(l => l.region === lugar.region)).slice(0, 3)])
    const buena = LETRAS[opciones.indexOf(lugar)]
    const conOpciones = nivel === 'facil'
    // Escrito también vale: el lugar o su ciudad
    const escrito = t => acierta(t, [lugar.lugar, lugar.donde.split(',')[0]], otros.filter(l => l.donde !== lugar.donde).flatMap(l => [l.lugar, l.donde.split(',')[0]]))

    const segundos = SEGUNDOS[nivel]
    const datos = { region: lugar.region, segundos, nivel: frase(`juegos.niveles.${nivel}`) }
    LETRAS.forEach((l, i) => { datos[l.toLowerCase()] = nombre(opciones[i]) })
    await rondaRapida(ctx, {
      nivel,
      segundos,
      unIntento: conOpciones,
      sueltas: t => (conOpciones && !!letraDe(t)) || escrito(t),
      respuesta: nombre(lugar),
      dato: frase('juegos.dondeCredito', { credito: foto.credito, pagina: foto.pagina }),
      acierta: t => (conOpciones && letraDe(t) ? letraDe(t) === buena : escrito(t)),
      preguntar: async () => [
        await responder({ image: foto.imagen, mimetype: foto.tipo, caption: frase(conOpciones ? 'juegos.donde' : 'juegos.dondeDificil', datos) },
          `foto de ${lugar.lugar}${conOpciones ? `, es la ${buena}` : ''}`)
      ],
      etapas: conOpciones ? [] : [{ segundos: segundos / 2, enviar: () => sock.sendMessage(chat, { text: frase('juegos.dondePista', { region: lugar.region, pais: lugar.donde.split(', ').at(-1), segundos: segundos / 2 }) }) }]
    })
  }
}
