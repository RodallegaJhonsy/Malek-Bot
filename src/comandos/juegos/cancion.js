import { exigirLibre, leerContenido, nivelPedido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { COLOR, escaparSvg, FUENTE, pantalla } from '../../utilidades/dibujo.js'
import { aNota, traerCancion } from '../../utilidades/deezer.js'
import { acierta } from '../../utilidades/textos.js'

// Fácil: 30 segundos de audio y dos pistas. Difícil: solo los primeros 10 segundos y una pista
const NIVELES = {
  facil: { recorte: undefined, segundos: 40, pistas: [15, 28] },
  dificil: { recorte: 10, segundos: 30, pistas: [18] }
}
const principal = t => t.split(/[(:]/)[0].trim()

// La portada del disco con el nombre de la canción
const portadaFinal = (c, frase) => pantalla(principal(c.titulo), 830, c.portada
  ? `<image x="110" y="120" width="500" height="500" href="data:image/jpeg;base64,${c.portada.toString('base64')}"/>
     <text x="360" y="700" text-anchor="middle" font-family="${FUENTE}" font-size="40" fill="${COLOR.casi}">${escaparSvg(c.artista.slice(0, 30))}</text>`
  : `<text x="360" y="420" text-anchor="middle" font-family="${FUENTE}" font-size="54" fill="${COLOR.casi}">${escaparSvg(c.artista.slice(0, 26))}</text>`)

export default {
  nombre: 'cancion',
  alias: ['song', 'musica', 'adivinacancion'],
  emoji: '🎵',
  descripcion: 'Escucha un pedazo y adivina la canción',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { sock, chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const todas = await leerContenido('canciones')
    const nivel = nivelPedido(texto, 60)
    const lista = nivel === 'facil' ? todas.filter(c => c.nivel === 'facil') : todas
    const { recorte, segundos, pistas } = NIVELES[nivel]

    // Algunas canciones no tienen audio en Deezer: se prueba con otra
    let elegida, cancion
    for (let intento = 1; !cancion; intento++) {
      elegida = await sinRepetir(chat, `cancion-${nivel}`, lista, c => `${c.artista} - ${c.titulo}`)
      cancion = await traerCancion(elegida).catch(e => { if (intento === 4) throw e })
    }
    exigirLibre(chat) // alguien pudo empezar otro juego mientras bajaba
    const nota = await aNota(cancion.audio, recorte)

    const correctas = [elegida.titulo, principal(elegida.titulo), ...elegida.otros]
    const otras = todas.filter(c => c !== elegida).map(c => principal(c.titulo))
    const correcta = t => acierta(t, correctas, otras)
    const letras = principal(elegida.titulo).replace(/[^\p{L}\p{N}]/gu, '').length
    const mensajesDePista = [
      () => frase('juegos.cancionArtista', { artista: cancion.artista }),
      () => frase('juegos.cancionLetras', { letra: principal(elegida.titulo)[0].toUpperCase(), letras })
    ]

    await rondaRapida(ctx, {
      nivel,
      segundos,
      sueltas: correcta,
      respuesta: elegida.titulo,
      acierta: correcta,
      dato: frase('juegos.cancionDato', { artista: cancion.artista, album: cancion.album || '-' }),
      preguntar: async () => [
        await responder(frase('juegos.cancion', { nivel: frase(`juegos.niveles.${nivel}`), segundos, oyes: recorte ?? 30 }), `canción: ${elegida.artista} - ${elegida.titulo}`),
        await sock.sendMessage(chat, nota ? { audio: nota, mimetype: 'audio/ogg; codecs=opus', ptt: true } : { audio: cancion.audio, mimetype: 'audio/mpeg' })
      ],
      etapas: pistas.map((cuando, i) => ({ segundos: cuando, enviar: () => sock.sendMessage(chat, { text: mensajesDePista[i]() }) })),
      imagenFinal: () => portadaFinal(cancion, frase)
    })
  }
}
