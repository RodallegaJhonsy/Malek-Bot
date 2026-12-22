import { elegir, exigirLibre, leerContenido, LETRAS, letraDe, mezclar, nivelPedido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { COLOR, ficha, pantalla } from '../../utilidades/dibujo.js'
import { acierta } from '../../utilidades/textos.js'

const SEGUNDOS = { facil: 12, dificil: 20 }
// Temas tan parecidos que un fácil podría tener dos respuestas
const SE_CRUZAN = [['ciudades', 'ciudades colombianas', 'países'], ['comida', 'colores'], ['superhéroes', 'mitología', 'espacio']]
const seCruzan = (a, b) => SE_CRUZAN.some(g => g.includes(a) && g.includes(b))

// En el difícil el intruso es del mismo tema (un reptil entre aves); en el fácil, de otro
function armar(intruso, categorias, nivel) {
  const suya = intruso.categoria
  const otras = categorias.filter(c => c !== suya && (nivel === 'dificil' ? c.familia === suya.familia : c.familia !== suya.familia && !seCruzan(c.familia, suya.familia)))
  for (let i = 0; i < 50; i++) {
    const principal = elegir(otras)
    if (principal.palabras.includes(intruso.palabra)) continue
    const tres = mezclar(principal.palabras).slice(0, 3)
    const opciones = mezclar([intruso.palabra, ...tres])
    // Si otra categoría junta al intruso con dos más, habría dos respuestas posibles
    const dudosa = categorias.some(c => c !== principal && opciones.filter(o => c.palabras.includes(o)).length > 2)
    if (!dudosa) return { principal, opciones }
  }
  throw new Error('no se pudo armar una ronda de intruso')
}

export default {
  nombre: 'intruso',
  alias: ['diferente', 'sobra'],
  emoji: '🕵️',
  descripcion: 'Encuentra cuál de las cuatro no pertenece',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const categorias = await leerContenido('categorias')
    const nivel = nivelPedido(texto, 35)
    const conHermanas = categorias.filter(c => nivel === 'facil' || categorias.some(o => o !== c && o.familia === c.familia))
    const intruso = await sinRepetir(chat, `intruso-${nivel}`,
      conHermanas.flatMap(categoria => categoria.palabras.map(palabra => ({ palabra, categoria }))),
      x => `${x.palabra}|${x.categoria.que}`)
    const { principal, opciones } = armar(intruso, categorias, nivel)
    const buena = LETRAS[opciones.indexOf(intruso.palabra)]

    const dibujar = resuelto => pantalla('¿Cuál no va?', 570, opciones.map((o, i) => ficha({
      x: 30 + (i % 2) * 340, y: 110 + (i >> 1) * 216, ancho: 320, alto: 196, texto: o, letra: LETRAS[i],
      color: !resuelto ? COLOR.ficha : LETRAS[i] === buena ? COLOR.mal : COLOR.bien
    })).join(''))

    const segundos = SEGUNDOS[nivel]
    await rondaRapida(ctx, {
      nivel,
      segundos,
      unIntento: true,
      sueltas: t => !!letraDe(t),
      respuesta: `${buena}. ${intruso.palabra}`,
      dato: frase('juegos.intrusoPorque', { que: principal.que.charAt(0).toLowerCase() + principal.que.slice(1) }),
      acierta: t => letraDe(t) === buena || (!letraDe(t) && acierta(t, [intruso.palabra], opciones.filter(o => o !== intruso.palabra))),
      preguntar: async () => [
        await responder({
          image: await dibujar(false),
          mimetype: 'image/png',
          caption: frase('juegos.intruso', { segundos, nivel: frase(`juegos.niveles.${nivel}`) })
        }, `intruso, es la ${buena}`)
      ],
      imagenFinal: () => dibujar(true)
    })
  }
}
