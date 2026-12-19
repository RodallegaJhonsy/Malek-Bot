import { exigirLibre, leerContenido, rondaRapida, sinRepetir } from './juegos.js'
import { cuadros, dibujarSvg, pantalla, pixelesDe, puntos, revelar } from '../utilidades/dibujo.js'
import { traerFoto } from '../utilidades/fotos.js'
import { acierta } from '../utilidades/textos.js'

const PISTAS = [9, 15, 26, 46] // cuadros por lado en cada pista
const CADA = 8

// Pone el logo completo sobre blanco, en un cuadrado. "ver" deja por fuera el nombre de la marca: [ancho, alto]
async function enBlanco(png, [ver1, ver2] = [1, 1]) {
  const ancho = png.readUInt32BE(16), alto = png.readUInt32BE(20)
  const a = ancho * ver1, b = alto * ver2
  const escala = 560 / Math.max(a, b)
  const listo = await dibujarSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="700" height="700"><rect width="700" height="700" fill="white"/><svg x="${350 - a * escala / 2}" y="${350 - b * escala / 2}" width="${a * escala}" height="${b * escala}" viewBox="0 0 ${a} ${b}"><image width="${ancho}" height="${alto}" href="data:image/png;base64,${png.toString('base64')}"/></svg></svg>`)
  return `<image width="100" height="100" href="data:image/png;base64,${listo.toString('base64')}"/>`
}

// !marca y !app: un logo pixelado que se va aclarando. Cada uno usa una lista de contenido/logos.json
export async function adivinaLogo(ctx, lista) {
  const { sock, chat, responder, frase } = ctx
  exigirLibre(chat)
  const todos = (await leerContenido('logos'))[lista]
  let logo, foto
  for (let intento = 1; !foto; intento++) {
    logo = await sinRepetir(chat, lista, todos, l => l.nombre)
    foto = await traerFoto(logo.archivo).catch(e => { if (intento === 3) throw e })
  }
  exigirLibre(chat) // alguien pudo empezar otro juego mientras bajaba la imagen
  const dibujo = await enBlanco(foto.imagen, logo.ver)
  const pixeles = await pixelesDe(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${dibujo}</svg>`, 368)
  const titulo = { marcas: '¿Qué marca es?', apps: '¿Qué app es?' }[lista]
  const pista = async i => ({
    image: await pantalla(titulo, 830, cuadros(pixeles, PISTAS[i]) + puntos(i + 1, PISTAS.length)),
    mimetype: 'image/png',
    caption: frase(i ? 'juegos.logoPista' : `juegos.${lista}`, { pista: i + 1, pistas: PISTAS.length, cada: CADA })
  })
  const correcta = t => acierta(t, [logo.nombre, ...logo.otros], todos.filter(o => o !== logo).map(o => o.nombre))
  await rondaRapida(ctx, {
    segundos: CADA * PISTAS.length,
    sueltas: correcta,
    respuesta: logo.nombre,
    acierta: correcta,
    preguntar: async () => [await responder(await pista(0), `logo de ${logo.nombre}`)],
    etapas: PISTAS.slice(1).map((_, i) => ({ segundos: CADA * (i + 1), enviar: async () => sock.sendMessage(chat, await pista(i + 1)) })),
    imagenFinal: () => revelar(logo.nombre, dibujo)
  })
}
