import { exigirLibre, leerContenido, nivelPedido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { leerDibujo, pantalla, pixelesDe, puntos, revelar } from '../../utilidades/dibujo.js'
import { acierta } from '../../utilidades/textos.js'

// Cuadros por lado en cada pista, y cada cuánto sale la siguiente
const PISTAS = { facil: [10, 16, 26, 44], dificil: [7, 11, 17, 28] }
const CADA = 10
const LADO = 640

// Reduce la imagen a pocos cuadros: cada uno es el color promedio de su zona
function cuadros({ lado, datos }, cantos) {
  const paso = lado / cantos
  const t = LADO / cantos
  const partes = []
  for (let f = 0; f < cantos; f++) {
    for (let c = 0; c < cantos; c++) {
      const suma = [0, 0, 0]
      let n = 0
      for (let y = Math.floor(f * paso); y < Math.floor((f + 1) * paso); y++) {
        for (let x = Math.floor(c * paso); x < Math.floor((c + 1) * paso); x++) {
          for (let k = 0; k < 3; k++) suma[k] += datos[(y * lado + x) * 4 + k]
          n++
        }
      }
      partes.push(`<rect x="${(40 + c * t).toFixed(2)}" y="${(110 + f * t).toFixed(2)}" width="${(t + 0.6).toFixed(2)}" height="${(t + 0.6).toFixed(2)}" fill="rgb(${suma.map(s => Math.round(s / n)).join()})"/>`)
    }
  }
  return `<g shape-rendering="crispEdges">${partes.join('')}</g>`
}

export default {
  nombre: 'pixel',
  alias: ['pixeles', 'misteriosa'],
  emoji: '🟪',
  descripcion: 'Adivina la imagen pixelada antes de que se aclare',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { sock, chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const objetos = await leerContenido('objetos')
    const nivel = nivelPedido(texto, 60)
    const objeto = await sinRepetir(chat, 'pixel', objetos, o => o.dibujo)
    const dibujo = await leerDibujo(objeto.dibujo)
    const imagen = await pixelesDe(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${dibujo}</svg>`, 352)

    const pistas = PISTAS[nivel]
    const pista = async i => ({
      image: await pantalla('Imagen misteriosa', 830, cuadros(imagen, pistas[i]) + puntos(i + 1, pistas.length)),
      mimetype: 'image/png',
      caption: frase(i ? 'juegos.pixelPista' : 'juegos.pixel', { pista: i + 1, pistas: pistas.length, cada: CADA, nivel: frase(`juegos.niveles.${nivel}`) })
    })
    await rondaRapida(ctx, {
      segundos: CADA * pistas.length,
      respuesta: objeto.nombre,
      acierta: t => acierta(t, [objeto.nombre, ...objeto.otros]),
      preguntar: async () => [await responder(await pista(0), `imagen misteriosa, es ${objeto.nombre}`)],
      etapas: pistas.slice(1).map((_, i) => ({ segundos: CADA * (i + 1), enviar: async () => sock.sendMessage(chat, await pista(i + 1)) })),
      imagenFinal: () => revelar(objeto.nombre, dibujo)
    })
  }
}
