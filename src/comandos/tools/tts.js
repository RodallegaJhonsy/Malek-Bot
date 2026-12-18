import * as consola from '../../utilidades/consola.js'
import { aNotaDeVoz } from '../../utilidades/conversiones.js'
import { textoCitado } from '../../utilidades/lectura.js'
import { Problema } from '../../utilidades/problema.js'

const IDIOMA = 'es'
const MAXIMO = 500
const POR_PEDIDO = 180 // la voz de Google acepta textos cortos: los largos se envían por partes

function partir(texto) {
  const partes = ['']
  for (const palabra of texto.split(/\s+/).flatMap(p => p.match(/.{1,180}/gu) ?? [])) {
    const junta = `${partes.at(-1)} ${palabra}`.trim()
    if (junta.length <= POR_PEDIDO) partes[partes.length - 1] = junta
    else partes.push(palabra)
  }
  return partes
}

async function pedirVoz(texto, idioma) {
  const datos = new URLSearchParams({ ie: 'UTF-8', client: 'tw-ob', tl: idioma, q: texto })
  const r = await fetch(`https://translate.google.com/translate_tts?${datos}`, {
    headers: { 'user-agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(15_000)
  })
  if (!r.ok || !r.headers.get('content-type')?.startsWith('audio/')) {
    consola.aviso(`La voz respondió ${r.status} ${r.headers.get('content-type') ?? ''}`)
    throw new Problema('tts.noDisponible')
  }
  return Buffer.from(await r.arrayBuffer())
}

export default {
  nombre: 'tts',
  alias: ['voz', 'decir'],
  emoji: '🗣️',
  descripcion: 'Convierte un texto en nota de voz',
  uso: '<texto>',

  async ejecutar({ msg, texto, responder, fallar, frase }) {
    const pedido = (texto || textoCitado(msg)).trim()
    // "en: hello" cambia el idioma
    const [, idioma = IDIOMA, dicho] = /^(?:(en|es|fr|pt|it|de|ja|ko):\s*)?(.*)$/is.exec(pedido)
    if (!dicho.trim()) fallar(frase('tts.sinTexto'))
    if (dicho.length > MAXIMO) fallar(frase('tts.muyLargo', { maximo: MAXIMO }))

    const audios = []
    for (const parte of partir(dicho.trim())) audios.push(await pedirVoz(parte, idioma.toLowerCase()))
    const audio = await aNotaDeVoz(Buffer.concat(audios))
    await responder({ audio, mimetype: 'audio/ogg; codecs=opus', ptt: true }, `nota de voz de ${Math.round(audio.length / 1024)} KB`)
  }
}
