import * as consola from './consola.js'
import { usarFfmpeg } from './ffmpeg.js'
import { Problema } from './problema.js'
import { normalizar } from './textos.js'

// Deezer deja oír 30 segundos de cada canción sin cuenta ni clave
const BASE = 'https://api.deezer.com'
const MAXIMO = 3 * 1024 * 1024
const SOSPECHOSAS = /karaoke|instrumental|8[ -]?bit|tribute|cover|in the style|made famous|piano version|lullaby|cuna/i
const deDeezer = url => /^https:\/\/([\w-]+\.)*dzcdn\.net\//.test(url)

const pedir = async url => {
  const r = await fetch(url, { signal: AbortSignal.timeout(12_000) })
  if (!r.ok) throw new Error(`respondió ${r.status}`)
  return r
}

async function buscar(q) {
  const datos = await (await pedir(`${BASE}/search?${new URLSearchParams({ q, limit: '25' })}`)).json()
  if (datos.error) throw new Error(datos.error.message ?? 'error de Deezer')
  return datos.data ?? []
}

// La mejor versión: del artista correcto, con audio, sin karaokes ni covers, y la más escuchada
function elegir(resultados, { artista, titulo }) {
  const quien = normalizar(artista.split(/,| ft\.?| feat\.?| x /i)[0])
  const que = normalizar(titulo.split(/[(:]/)[0])
  return resultados
    .filter(c => c.preview && deDeezer(c.preview))
    .filter(c => normalizar(c.artist?.name ?? '').includes(quien) || quien.includes(normalizar(c.artist?.name ?? '-')))
    .filter(c => normalizar(c.title_short ?? c.title ?? '').includes(que))
    .filter(c => !SOSPECHOSAS.test(`${c.title} ${c.album?.title ?? ''}`))
    .sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0))[0]
}

async function bajar(url, tipo) {
  const r = await pedir(url)
  if (!deDeezer(r.url || url) || !tipo.test(r.headers.get('content-type') ?? '')) throw new Error('no es lo que esperaba')
  const datos = Buffer.from(await r.arrayBuffer())
  if (datos.length > MAXIMO) throw new Error('es demasiado grande')
  return datos
}

// { titulo, artista, album, audio (mp3), portada (jpg o undefined) }
export async function traerCancion(cancion) {
  try {
    const exacta = await buscar(`artist:"${cancion.artista}" track:"${cancion.titulo}"`)
    const elegida = elegir(exacta, cancion) ?? elegir(await buscar(`${cancion.artista} ${cancion.titulo}`), cancion)
    if (!elegida) throw new Error('no la encontré con audio')
    const [audio, portada] = await Promise.all([
      bajar(elegida.preview, /audio|mpeg|octet/),
      elegida.album?.cover_big ? bajar(elegida.album.cover_big, /image\/(jpeg|png)/).catch(() => undefined) : undefined
    ])
    return { titulo: cancion.titulo, artista: elegida.artist.name, album: elegida.album?.title ?? '', audio, portada }
  } catch (e) {
    consola.aviso(`Canción "${cancion.artista} - ${cancion.titulo}": ${e.message}`)
    throw new Problema('juegos.sinMusica')
  }
}

// Nota de voz de WhatsApp (sin nombre ni datos que delaten la canción). "segundos" la recorta
export async function aNota(mp3, segundos) {
  try {
    return (await usarFfmpeg(mp3, {
      admite: ['audio'],
      extension: 'ogg',
      intentos: () => [{ segundos, opciones: ['-map', '0:a:0', '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '48k'] }]
    })).datos
  } catch (e) {
    if (e instanceof Problema && e.clave !== 'archivos.sinFfmpeg') throw e
    return undefined // sin ffmpeg se manda el mp3 tal cual
  }
}
