import { exigirLibre, leerContenido, nivelPedido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { COLOR, escaparSvg, FUENTE, pantalla } from '../../utilidades/dibujo.js'
import * as consola from '../../utilidades/consola.js'
import { Problema } from '../../utilidades/problema.js'
import { acierta } from '../../utilidades/textos.js'

// Las imágenes oficiales que usa PokeAPI, guardadas en GitHub. Los nombres en español están en contenido/pokemon.json
const IMAGEN = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`
const CADA = 10

async function traerImagen(id) {
  try {
    const r = await fetch(IMAGEN(id), { signal: AbortSignal.timeout(12_000) })
    if (!r.ok || !/image\/png/.test(r.headers.get('content-type') ?? '')) throw new Error(`respondió ${r.status}`)
    const png = Buffer.from(await r.arrayBuffer())
    if (png.length > 3 * 1024 * 1024) throw new Error('es demasiado grande')
    return png
  } catch (e) {
    consola.aviso(`Imagen del Pokémon #${id}: ${e.message}`)
    throw new Problema('juegos.sinPokemon')
  }
}

// Fondo de rayos como en la serie, con el Pokémon en negro o a color
function escena(png, silueta) {
  const rayos = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8, b = a + Math.PI / 16
    const punto = ang => `${360 + 520 * Math.cos(ang)},${430 + 520 * Math.sin(ang)}`
    return `<polygon points="360,430 ${punto(a)} ${punto(b)}" fill="white" opacity="0.13"/>`
  }).join('')
  return `<defs>
      <radialGradient id="fondo"><stop offset="0" stop-color="#8fdcff"/><stop offset="1" stop-color="#1d5fc4"/></radialGradient>
      <clipPath id="marco"><rect x="40" y="110" width="640" height="640" rx="32"/></clipPath>
      <filter id="negro" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0.06  0 0 0 0 0.07  0 0 0 0 0.11  0 0 0 1 0"/></filter>
    </defs>
    <g clip-path="url(#marco)"><rect x="40" y="110" width="640" height="640" fill="url(#fondo)"/>${rayos}</g>
    <image x="90" y="160" width="540" height="540" href="data:image/png;base64,${png.toString('base64')}"${silueta ? ' filter="url(#negro)"' : ''}/>`
}

// !pokemon 3 elige la generación; fácil es la primera (los 151 de siempre)
function grupoPedido(texto, todos) {
  const gen = /(?:gen\s*)?\b([1-9])\b/i.exec(texto)?.[1]
  if (gen) return { nivel: Number(gen) <= 2 ? 'facil' : 'dificil', lista: todos.filter(p => p.gen === Number(gen)), clave: `gen${gen}` }
  const nivel = nivelPedido(texto, 50)
  return { nivel, lista: nivel === 'facil' ? todos.filter(p => p.gen === 1) : todos, clave: nivel }
}

export default {
  nombre: 'pokemon',
  alias: ['quienes', 'pokémon'],
  emoji: '⚡',
  descripcion: '¿Quién es ese Pokémon? Adivina por la silueta',
  uso: '[facil | dificil | 1-9]',

  async ejecutar(ctx) {
    const { sock, chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const todos = await leerContenido('pokemon')
    const { nivel, lista, clave } = grupoPedido(texto, todos)
    const poke = await sinRepetir(chat, `pokemon-${clave}`, lista, p => String(p.id))
    const png = await traerImagen(poke.id)
    exigirLibre(chat)

    const correcta = t => acierta(t, [poke.nombre, poke.ingles], todos.filter(p => p !== poke).map(p => p.nombre))
    const tipos = poke.tipos.join(' / ')
    await rondaRapida(ctx, {
      nivel,
      segundos: CADA * 3,
      sueltas: correcta,
      respuesta: poke.nombre,
      acierta: correcta,
      dato: frase('juegos.pokemonDato', { numero: String(poke.id).padStart(3, '0'), tipos, gen: poke.gen }),
      preguntar: async () => [await responder({
        image: await pantalla('¿Quién es ese Pokémon?', 800, escena(png, true)), mimetype: 'image/png',
        caption: frase('juegos.pokemon', { nivel: frase(`juegos.niveles.${nivel}`), segundos: CADA * 3 })
      }, `silueta de ${poke.nombre}`)],
      etapas: [
        { segundos: CADA, enviar: () => sock.sendMessage(chat, { text: frase('juegos.pokemonTipo', { tipos, genero: poke.genero }) }) },
        { segundos: CADA * 2, enviar: () => sock.sendMessage(chat, { text: frase('juegos.pokemonLetras', { letra: poke.nombre[0], letras: poke.nombre.replace(/[^\p{L}\p{N}]/gu, '').length }) }) }
      ],
      imagenFinal: () => pantalla(poke.nombre, 800, escena(png, false))
    })
  }
}
