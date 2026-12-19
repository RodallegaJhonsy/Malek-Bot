// Escribe dentro de un sticker (.webp) los datos que WhatsApp muestra al tocarlo: paquete y autor.
const esWebp = b => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'

function separar(b, desde) {
  const partes = []
  for (let i = desde; i + 8 <= b.length;) {
    const largo = b.readUInt32LE(i + 4)
    partes.push({ id: b.toString('latin1', i, i + 4), datos: b.subarray(i + 8, i + 8 + largo) })
    i += 8 + largo + (largo % 2)
  }
  return partes
}

function leerPartes(webp) {
  if (!esWebp(webp)) throw new Error('No es un archivo WebP')
  return separar(webp, 12)
}

function unirPartes(partes) {
  const trozos = partes.flatMap(({ id, datos }) => {
    const cabeza = Buffer.alloc(8)
    cabeza.write(id, 'latin1')
    cabeza.writeUInt32LE(datos.length, 4)
    return [cabeza, datos, Buffer.alloc(datos.length % 2)]
  })
  const cuerpo = Buffer.concat([Buffer.from('WEBP'), ...trozos])
  const inicio = Buffer.alloc(8)
  inicio.write('RIFF')
  inicio.writeUInt32LE(cuerpo.length, 4)
  return Buffer.concat([inicio, cuerpo])
}

// WhatsApp lee los datos como un JSON guardado en el EXIF, en la etiqueta 0x5741 ("AW")
function crearExif({ id, paquete, autor, emojis }) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': id,
    'sticker-pack-name': paquete,
    'sticker-pack-publisher': autor,
    emojis
  }))
  const cabeza = Buffer.from('49492a00080000000100415707000000000016000000', 'hex')
  cabeza.writeUInt32LE(json.length, 14)
  return Buffer.concat([cabeza, json])
}

const ES_ANIMADO = 0x02
const TIENE_EXIF = 0x08
const TIENE_TRANSPARENCIA = 0x10

const VISIBLES = ['VP8X', 'ANIM', 'ANMF', 'ALPH', 'VP8 ', 'VP8L']

export function firmarSticker(webp, datos, lado = 512) {
  // Solo lo que hace falta para verlo: con datos extra (perfiles, etiquetas de origen) WhatsApp no muestra el sticker
  const partes = leerPartes(webp).filter(p => VISIBLES.includes(p.id))
  let cabecera = partes.find(p => p.id === 'VP8X')
  if (!cabecera) {
    // Un WebP simple no admite EXIF: se le agrega la cabecera extendida
    cabecera = { id: 'VP8X', datos: Buffer.alloc(10) }
    const imagen = partes.find(p => p.id === 'VP8L')
    if (imagen && imagen.datos[4] & 0x10) cabecera.datos[0] |= TIENE_TRANSPARENCIA
    cabecera.datos.writeUIntLE(lado - 1, 4, 3)
    cabecera.datos.writeUIntLE(lado - 1, 7, 3)
    partes.unshift(cabecera)
  }
  cabecera.datos = Buffer.from(cabecera.datos)
  // Se conservan las marcas de animación y transparencia; las demás ya no aplican
  cabecera.datos[0] = (cabecera.datos[0] & (ES_ANIMADO | TIENE_TRANSPARENCIA)) | TIENE_EXIF
  partes.push({ id: 'EXIF', datos: crearExif(datos) })
  return unirPartes(partes)
}

// ffmpeg no lee stickers animados: de ellos se saca la primera imagen como un WebP normal
export function cuadroQuieto(webp) {
  if (!esWebp(webp)) return { webp, animado: false }
  const partes = leerPartes(webp)
  const cuadro = partes.find(p => p.id === 'ANMF')
  if (!cuadro) return { webp, animado: false }
  const imagen = separar(cuadro.datos, 16).filter(p => ['ALPH', 'VP8 ', 'VP8L'].includes(p.id))
  const cabecera = { id: 'VP8X', datos: Buffer.alloc(10) }
  if (imagen.some(p => p.id !== 'VP8 ')) cabecera.datos[0] = TIENE_TRANSPARENCIA
  cuadro.datos.copy(cabecera.datos, 4, 6, 12) // ancho y alto
  // El cuadro puede ser solo un pedazo del sticker: se indica dónde va
  const total = partes.find(p => p.id === 'VP8X').datos
  const numero = (b, i) => b.readUIntLE(i, 3)
  const lienzo = {
    ancho: numero(total, 4) + 1,
    alto: numero(total, 7) + 1,
    x: numero(cuadro.datos, 0) * 2,
    y: numero(cuadro.datos, 3) * 2
  }
  return { webp: unirPartes([cabecera, ...imagen]), animado: true, lienzo }
}
