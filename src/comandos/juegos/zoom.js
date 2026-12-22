import { elegir, exigirLibre, leerContenido, nivelPedido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { leerDibujo, pantalla, pixelesDe, puntos, recorte, revelar } from '../../utilidades/dibujo.js'
import { acierta } from '../../utilidades/textos.js'

// Qué tanto del dibujo (de 100×100) se ve en cada pista, y cada cuánto se aleja
const PISTAS = { facil: [20, 32, 50], dificil: [14, 22, 36] }
const CADA = 12

// Busca una zona llena de dibujo y con varios colores: un pedazo liso no da ninguna pista
function zonaInteresante({ lado, datos }, ancho) {
  const escala = lado / 100
  const t = Math.round(ancho * escala)
  const zonas = []
  for (let y = 0; y + t <= lado; y += 2) {
    for (let x = 0; x + t <= lado; x += 2) {
      let lleno = 0
      const s = [0, 0, 0]
      const s2 = [0, 0, 0]
      for (let j = y; j < y + t; j++) {
        for (let i = x; i < x + t; i++) {
          const p = (j * lado + i) * 4
          // El fondo es liso: se reconoce comparando con la esquina
          if (Math.abs(datos[p] - datos[0]) + Math.abs(datos[p + 1] - datos[1]) + Math.abs(datos[p + 2] - datos[2]) < 40) continue
          lleno++
          for (let k = 0; k < 3; k++) { s[k] += datos[p + k]; s2[k] += datos[p + k] ** 2 }
        }
      }
      if (!lleno) continue
      const variedad = s.reduce((v, _, k) => v + s2[k] / lleno - (s[k] / lleno) ** 2, 0)
      const parte = lleno / (t * t)
      zonas.push({ x: (x + t / 2) / escala, y: (y + t / 2) / escala, nota: Math.min(Math.sqrt(variedad), 70) * Math.min(parte / 0.85, 1) ** 2 })
    }
  }
  zonas.sort((a, b) => b.nota - a.nota)
  return elegir(zonas.slice(0, Math.max(1, Math.floor(zonas.length / 8))))
}

export default {
  nombre: 'zoom',
  alias: ['queveo', 'lupa'],
  emoji: '🔍',
  descripcion: 'Adivina qué es con la imagen muy de cerca',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { sock, chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const objetos = await leerContenido('objetos')
    const nivel = nivelPedido(texto, 60)
    const objeto = await sinRepetir(chat, 'zoom', objetos, o => o.dibujo)
    const dibujo = await leerDibujo(objeto.dibujo)
    const pistas = PISTAS[nivel]
    const zona = zonaInteresante(await pixelesDe(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${dibujo}</svg>`, 70), pistas[0])

    const acercado = ancho => {
      const borde = v => Math.max(0, Math.min(100 - ancho, v - ancho / 2))
      return recorte(dibujo, borde(zona.x), borde(zona.y), ancho)
    }
    const pista = async i => ({
      image: await pantalla('¿Qué estoy viendo?', 830, (await acercado(pistas[i])) + puntos(i + 1, pistas.length)),
      mimetype: 'image/png',
      caption: frase(i ? 'juegos.zoomPista' : 'juegos.zoom', { pista: i + 1, pistas: pistas.length, cada: CADA, nivel: frase(`juegos.niveles.${nivel}`) })
    })
    await rondaRapida(ctx, {
      nivel,
      segundos: CADA * pistas.length,
      respuesta: objeto.nombre,
      acierta: t => acierta(t, [objeto.nombre, ...objeto.otros]),
      preguntar: async () => [await responder(await pista(0), `imagen de cerca, es ${objeto.nombre}`)],
      etapas: pistas.slice(1).map((_, i) => ({ segundos: CADA * (i + 1), enviar: async () => sock.sendMessage(chat, await pista(i + 1)) })),
      imagenFinal: () => revelar(objeto.nombre, dibujo)
    })
  }
}
