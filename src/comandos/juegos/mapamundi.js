import { readFile } from 'node:fs/promises'
import { exigirLibre, leerContenido, LETRAS, letraDe, mezclar, nivelPedido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { COLOR_LETRA, ficha, pantalla } from '../../utilidades/dibujo.js'
import { rutas } from '../../utilidades/rutas.js'
import { kilometros } from '../../utilidades/mapa.js'

const SEGUNDOS = { facil: 15, dificil: 20 }
const ANCHO = 680

// Qué parte del mundo se ve (en grados) y cómo pasar de coordenadas a la imagen
function encuadre(puntos, nivel) {
  let izq = -180, der = 180, arriba = 80, abajo = -57
  let estirar = 1.35 // los mapas del mundo se ven más altos de lo que son
  if (nivel === 'dificil') {
    const lat = puntos.map(p => p.lat)
    const lon = puntos.map(p => p.lon)
    const medio = (Math.min(...lat) + Math.max(...lat)) / 2
    estirar = 1 / Math.cos(medio * Math.PI / 180)
    const alto = Math.max((Math.max(...lat) - Math.min(...lat)) * 1.5, 7)
    const ancho = Math.max((Math.max(...lon) - Math.min(...lon)) * 1.35, alto * estirar * 1.1, 10)
    const altoFinal = Math.max(alto, ancho / estirar / 1.35)
    const centro = (Math.min(...lon) + Math.max(...lon)) / 2
    ;[izq, der, arriba, abajo] = [centro - ancho / 2, centro + ancho / 2, medio + altoFinal / 2, medio - altoFinal / 2]
  }
  const escala = ANCHO / (der - izq)
  const alto = (arriba - abajo) * escala * estirar
  return { izq, der, arriba, abajo, escala, estirar, alto, x: p => 20 + (p.lon - izq) * escala, y: p => 110 + (arriba - p.lat) * escala * estirar }
}

// Elige otros tres lugares: lejos en el fácil, vecinos en el difícil
function vecinos(lugar, lugares, nivel) {
  if (nivel === 'facil') {
    const elegidos = [lugar]
    for (const p of mezclar(lugares.filter(l => l.nivel === 'facil'))) {
      if (elegidos.length < 4 && elegidos.every(e => kilometros(e, p) > 2200)) elegidos.push(p)
    }
    return elegidos
  }
  const cerca = lugares.filter(l => l !== lugar && !l.zona && Math.abs(l.lon - lugar.lon) < 120)
    .sort((a, b) => kilometros(a, lugar) - kilometros(b, lugar))
  for (const separacion of [85, 70, 55]) {
    for (let cuantos = 8; cuantos <= 40; cuantos += 4) {
      for (let intento = 0; intento < 6; intento++) {
        const puntos = [lugar, ...mezclar(cerca.slice(0, cuantos)).slice(0, 3)]
        const e = encuadre(puntos, nivel)
        const lejos = puntos.every((a, i) => puntos.every((b, j) => j <= i || Math.hypot(e.x(a) - e.x(b), e.y(a) - e.y(b)) > separacion))
        if (lejos && e.alto < 900) return puntos
      }
    }
  }
  return [lugar, ...cerca.slice(0, 3)]
}

const pin = (x, y, letra, apagado) =>
  `<g opacity="${apagado ? 0.45 : 1}"><path d="M${x} ${y}C${x - 6} ${y - 14} ${x - 23} ${y - 24} ${x - 23} ${y - 42}a23 23 0 0 1 46 0C${x + 23} ${y - 24} ${x + 6} ${y - 14} ${x} ${y}Z" fill="${COLOR_LETRA[letra]}" stroke="white" stroke-width="3"/><circle cx="${x}" cy="${y}" r="4" fill="white"/><text x="${x}" y="${y - 32}" text-anchor="middle" font-family="Lilita One" font-size="29" fill="white">${letra}</text></g>`

async function dibujarMapa(opciones, nivel, buena) {
  const mapa = JSON.parse(await readFile(rutas.mapa, 'utf8'))
  const e = encuadre(opciones, nivel)
  const tierra = mapa[nivel === 'facil' ? 'mundo' : 'region']
    .filter(([x1, y1, x2, y2]) => x2 > e.izq && x1 < e.der && y2 > -e.arriba && y1 < -e.abajo)
    .map(p => p[4]).join('')
  const pines = opciones.map((p, i) => ({ p, letra: LETRAS[i] })).sort((a, b) => b.p.lat - a.p.lat)
    .map(({ p, letra }) => pin(e.x(p), e.y(p), letra, buena && letra !== buena)).join('')
  const nombres = !buena ? '' : opciones.map((p, i) => ficha({
    x: 20 + (i % 2) * 346, y: 134 + e.alto + (i >> 1) * 106, ancho: 334, alto: 94, texto: `${LETRAS[i]}.\u00a0${p.lugar}`,
    color: LETRAS[i] === buena ? '#2fa35b' : undefined
  })).join('')
  return pantalla('Mapamundi', Math.round(e.alto + 130 + (buena ? 220 : 0)),
    `<svg x="20" y="110" width="${ANCHO}" height="${e.alto}" viewBox="${e.izq} ${-e.arriba} ${e.der - e.izq} ${e.arriba - e.abajo}" preserveAspectRatio="none"><rect x="${e.izq}" y="${-e.arriba}" width="100%" height="100%" fill="#1d3557"/><path d="${tierra}" fill="#6fa66b" stroke="#1d3557" stroke-width="${1 / e.escala}" stroke-linejoin="round"/></svg>${pines}${nombres}`)
}

export default {
  nombre: 'mapamundi',
  alias: ['mapa', 'ubicacion'],
  emoji: '🗺️',
  descripcion: 'Señala dónde queda el lugar en el mapa',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const lugares = await leerContenido('lugares')
    const nivel = nivelPedido(texto, 40)
    const lugar = await sinRepetir(chat, `mapamundi-${nivel}`, lugares.filter(l => (nivel === 'facil' ? l.nivel === 'facil' : !l.zona)), l => l.lugar)
    const opciones = mezclar(vecinos(lugar, lugares, nivel))
    const buena = LETRAS[opciones.indexOf(lugar)]

    const segundos = SEGUNDOS[nivel]
    await rondaRapida(ctx, {
      nivel,
      segundos,
      unIntento: true,
      sueltas: t => !!letraDe(t),
      respuesta: `${buena}. ${lugar.lugar}`,
      acierta: t => letraDe(t) === buena,
      preguntar: async () => [
        await responder({
          image: await dibujarMapa(opciones, nivel),
          mimetype: 'image/png',
          caption: frase('juegos.mapamundi', { lugar: lugar.lugar, segundos, nivel: frase(`juegos.niveles.${nivel}`) })
        }, `${lugar.lugar}, es la ${buena}`)
      ],
      imagenFinal: () => dibujarMapa(opciones, nivel, buena)
    })
  }
}
