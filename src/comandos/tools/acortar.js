import { textoCitado } from '../../utilidades/lectura.js'
import { Problema } from '../../utilidades/problema.js'

// is.gd: gratis, sin clave. Los enlaces que crea no caducan
const ENLACE = /\b(?:https?:\/\/|www\.)[^\s<>"]+/i
const ERRORES = { 1: 'acortar.malEnlace', 2: 'acortar.malNombre', 3: 'acortar.muchos', 4: 'acortar.caido' }

function enlaceDe(texto) {
  const encontrado = ENLACE.exec(texto ?? '')?.[0].replace(/[),.;!?]+$/, '')
  if (!encontrado) return undefined
  try {
    const url = new URL(/^https?:\/\//i.test(encontrado) ? encontrado : `https://${encontrado}`)
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : undefined
  } catch { return undefined }
}

export default {
  nombre: 'acortar',
  alias: ['short', 'acortarlink', 'link-corto'],
  emoji: '🔗',
  descripcion: 'Acorta un enlace largo (o el del mensaje que respondes)',
  uso: '<enlace> [nombre]',

  async ejecutar({ msg, texto, datos, frase, fallar, responder }) {
    const largo = enlaceDe(texto) ?? enlaceDe(textoCitado(msg))
    if (!largo) fallar(frase('acortar.sinEnlace'))
    if (/^https?:\/\/(is|v)\.gd\//i.test(largo)) fallar(frase('acortar.yaCorto'))
    if (largo.length > 5000) fallar(frase('acortar.muyLargo'))
    // Un nombre propio, si lo dieron: is.gd acepta de 5 a 30 letras, números o _
    const nombre = datos.length === 2 ? datos.find(d => !enlaceDe(d)) : undefined
    if (nombre && !/^\w{5,30}$/.test(nombre)) fallar(frase('acortar.reglasNombre'))

    const consulta = new URLSearchParams({ format: 'json', url: largo, ...(nombre ? { shorturl: nombre } : {}) })
    const r = await fetch(`https://is.gd/create.php?${consulta}`, { signal: AbortSignal.timeout(10_000) })
    const respuesta = await r.json().catch(() => ({ errorcode: 4 }))
    if (respuesta.errorcode || !respuesta.shorturl?.startsWith('https://is.gd/')) throw new Problema(ERRORES[respuesta.errorcode] ?? 'acortar.caido')

    const mostrar = largo.length > 70 ? `${largo.slice(0, 67)}...` : largo
    await responder(frase('acortar.listo', { corto: respuesta.shorturl, largo: mostrar }), `enlace corto ${respuesta.shorturl}`)
  }
}
