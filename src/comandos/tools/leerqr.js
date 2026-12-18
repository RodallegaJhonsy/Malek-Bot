import { leerCodigos } from '../../utilidades/codigos.js'
import { buscarMedio, descargar } from '../../utilidades/multimedia.js'

// WIFI:T:WPA;S:MiCasa;P:clave;;
function leerWifi(texto) {
  const campo = letra => new RegExp(`[;:]${letra}:((?:\\\\.|[^;\\\\])*)`).exec(texto)?.[1].replace(/\\(.)/g, '$1')
  return { red: campo('S') ?? '?', clave: campo('P') || 'sin clave' }
}

// Los QR de pago guardan pares: 2 cifras de etiqueta, 2 de largo y el valor. La 59 es el nombre del negocio.
function nombreDelPago(texto) {
  for (let i = 0; i + 4 <= texto.length;) {
    const largo = Number(texto.slice(i + 2, i + 4))
    if (Number.isNaN(largo)) return
    if (texto.slice(i, i + 2) === '59') return texto.slice(i + 4, i + 4 + largo)
    i += 4 + largo
  }
}

function clasificar({ texto, esQr }) {
  if (/^https?:\/\//i.test(texto) && URL.canParse(texto)) return ['enlace', { dominio: new URL(texto).hostname }]
  if (/^WIFI:/i.test(texto)) return ['wifi', leerWifi(texto)]
  if (/^000201/.test(texto)) return ['pago', { nombre: nombreDelPago(texto) ?? 'desconocido' }]
  if (/^(BEGIN:VCARD|MECARD:)/i.test(texto)) return ['contacto', {}]
  return [esQr ? 'texto' : 'codigo', {}]
}

export default {
  nombre: 'leerqr',
  alias: ['scan', 'escanear'],
  emoji: '🔎',
  descripcion: 'Lee el QR o código de barras de una foto',
  segundosMaximos: 120,

  async ejecutar({ sock, msg, responder, fallar, frase, tarjeta }) {
    const medio = buscarMedio(msg)
    if (!['image', 'document', 'sticker'].includes(medio?.tipo)) fallar(frase('leerqr.sinFoto'))
    const codigos = await leerCodigos(await descargar(sock, medio))
    if (!codigos.length) fallar(frase('leerqr.noVeo'))

    const lineas = codigos.flatMap(c => {
      const [tipo, datos] = clasificar(c)
      const partes = [frase(`leerqr.tipos.${tipo}`, datos)]
      if (tipo !== 'wifi' && tipo !== 'pago') partes.push([...c.texto].slice(0, 800).join(''))
      if (tipo === 'enlace') partes.push(frase('leerqr.cuidado'))
      return [...partes, '']
    })
    const texto = tarjeta('info', frase('leerqr.titulo'), lineas.slice(0, -1))
    await responder({ text: texto, linkPreview: null }, `${codigos.length} código(s)`)
  }
}
