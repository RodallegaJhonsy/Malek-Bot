import { azar, exigirLibre, leerContenido, mezclar, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'

const LADO = 8
const SEGUNDOS = 30
const NUMEROS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣']
// Algunos teclados agregan un carácter invisible al emoji
const mismo = (a, b) => a.trim().replace(/\ufe0f/g, '') === b.replace(/\ufe0f/g, '')
const lugarDe = t => /^\s*([1-8])\s*[,.\-y ]?\s*([1-8])\s*$/i.exec(t)?.slice(1).map(Number)

export default {
  nombre: 'intruso2',
  alias: ['emojiintruso', 'ojo'],
  emoji: '🔬',
  descripcion: 'Encuentra el emoji diferente entre 64',

  async ejecutar(ctx) {
    const { chat, responder, frase } = ctx
    exigirLibre(chat)
    const par = await sinRepetir(chat, 'intruso2', await leerContenido('parecidos'), p => p.join(''))
    const [comun, intruso] = mezclar(par)
    const fila = azar(LADO), columna = azar(LADO)
    const cuadro = [`⬛${NUMEROS.join('')}`, ...NUMEROS.map((n, f) =>
      n + Array.from({ length: LADO }, (_, c) => (f === fila && c === columna ? intruso : comun)).join(''))].join('\n')
    await rondaRapida(ctx, {
      segundos: SEGUNDOS,
      unIntento: true,
      sueltas: t => !!lugarDe(t) || mismo(t, intruso),
      respuesta: frase('juegos.intruso2Lugar', { intruso, fila: fila + 1, columna: columna + 1 }),
      acierta: t => (lugarDe(t) ? lugarDe(t).join() === `${fila + 1},${columna + 1}` : mismo(t, intruso)),
      preguntar: async () => [
        await responder(frase('juegos.intruso2', { cuadro, segundos: SEGUNDOS }), `intruso ${intruso} en fila ${fila + 1}, columna ${columna + 1}`)
      ]
    })
  }
}
