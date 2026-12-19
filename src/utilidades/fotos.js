import * as consola from './consola.js'
import { Problema } from './problema.js'

// Wikimedia pide que cada programa se identifique
const QUIEN = { 'user-agent': 'MalekBot/1.0 (https://github.com/RodallegaJhonsy/Malek-Bot)' }
const MAXIMO = 5 * 1024 * 1024
const deWikimedia = url => /^https:\/\/([\w-]+\.)*wikimedia\.org\//.test(url)

const pedir = async url => {
  const r = await fetch(url, { headers: QUIEN, signal: AbortSignal.timeout(12_000) })
  if (!r.ok) throw new Error(`respondió ${r.status}`)
  return r
}

// Descarga una foto libre de Wikimedia Commons: { imagen, credito, pagina }
export async function traerFoto(archivo) {
  try {
    const consulta = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', titles: `File:${archivo}`, prop: 'imageinfo',
      iiprop: 'url|extmetadata', iiurlwidth: '960', iiextmetadatafilter: 'Artist|LicenseShortName'
    })
    const datos = await (await pedir(`https://commons.wikimedia.org/w/api.php?${consulta}`)).json()
    const info = datos.query?.pages?.[0]?.imageinfo?.[0]
    if (!info?.thumburl || !deWikimedia(info.thumburl)) throw new Error('no trajo la foto')
    const r = await pedir(info.thumburl)
    if (!deWikimedia(r.url || info.thumburl) || !/^image\/(jpeg|png)/.test(r.headers.get('content-type') ?? '')) throw new Error('no es una foto')
    const imagen = Buffer.from(await r.arrayBuffer())
    if (imagen.length > MAXIMO) throw new Error('es demasiado grande')
    const limpio = t => (t ?? '').replace(/<[^>]*>/g, ' ').replace(/&\w+;|[*_~`\s]+/g, ' ').trim().slice(0, 60)
    const { Artist, LicenseShortName } = info.extmetadata ?? {}
    return {
      imagen,
      tipo: r.headers.get('content-type'),
      credito: [limpio(Artist?.value), limpio(LicenseShortName?.value)].filter(Boolean).join(', ') || 'Wikimedia Commons',
      pagina: info.descriptionshorturl ?? info.descriptionurl ?? ''
    }
  } catch (e) {
    consola.aviso(`Foto "${archivo}": ${e.message}`)
    throw new Problema('juegos.sinFotos')
  }
}
