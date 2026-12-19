import { usarFfmpeg } from './ffmpeg.js'
import { cuadroQuieto } from './webp.js'

// Cambia lo transparente por blanco, porque las fotos JPG no guardan transparencia
export const FONDO_BLANCO = 'split[a][b];[a]drawbox=c=white:replace=1:t=fill[f];[f][b]overlay=format=rgb'

const LADO = 512
const ENCUADRES = {
  // Completa, con los bordes transparentes
  completo: `scale=${LADO}:${LADO}:force_original_aspect_ratio=decrease,format=rgba,pad=${LADO}:${LADO}:(ow-iw)/2:(oh-ih)/2:color=black@0`,
  // Llena todo el cuadro y corta lo que sobra
  recortado: `scale=${LADO}:${LADO}:force_original_aspect_ratio=increase,crop=${LADO}:${LADO}`
}

// Foto, video o GIF -> sticker. De los videos usa los primeros 6 segundos.
export async function aSticker(original, encuadre = 'completo') {
  const { datos, clase } = await usarFfmpeg(original, {
    admite: ['imagen', 'video'],
    extension: 'webp',
    pesoMaximo: 480_000, // WhatsApp no acepta stickers animados de más de 500 KB
    intentos: clase => clase === 'imagen'
      ? [80, 40].map(q => ({
          opciones: ['-vf', ENCUADRES[encuadre], '-frames:v', '1', '-c:v', 'libwebp', '-q:v', String(q)]
        }))
      : [[50, 12, 6], [30, 10, 6], [10, 8, 6], [10, 8, 3]].map(([q, fps, segundos]) => ({
          segundos,
          opciones: ['-vf', `fps=${fps},${ENCUADRES[encuadre]}`, '-an', '-c:v', 'libwebp_anim', '-loop', '0', '-compression_level', '2', '-q:v', String(q)]
        }))
  })
  return { webp: datos, animado: clase === 'video' }
}

// Sticker -> foto con fondo blanco. De un sticker animado sale la primera imagen.
export async function aFoto(sticker) {
  const { webp, animado, lienzo: l } = cuadroQuieto(sticker)
  const ubicar = l ? `pad=${l.ancho}:${l.alto}:${l.x}:${l.y}:color=black@0,` : ''
  const fondoBlanco = `format=rgba,${ubicar}${FONDO_BLANCO}`
  const jpg = async (filtro, q) => (await usarFfmpeg(webp, {
    admite: ['imagen'],
    extension: 'jpg',
    intentos: () => [{ opciones: ['-vf', filtro, '-frames:v', '1', '-c:v', 'mjpeg', '-pix_fmt', 'yuvj420p', '-q:v', String(q)] }]
  })).datos
  const foto = await jpg(fondoBlanco, 2)
  // La vista previa borrosa que WhatsApp muestra mientras descarga
  const miniatura = await jpg(`${fondoBlanco},scale=48:48:force_original_aspect_ratio=decrease`, 8)
  return { foto, miniatura: miniatura.toString('base64'), animado }
}

// Video o audio -> mp3, máximo 10 minutos
export const aMp3 = async original => (await usarFfmpeg(original, {
  admite: ['video', 'audio'],
  extension: 'mp3',
  intentos: () => [{ segundos: 600, opciones: ['-map', '0:a:0', '-vn', '-c:a', 'libmp3lame', '-b:a', '128k'] }]
})).datos

// Audio -> nota de voz como las que se graban en WhatsApp
export const aNotaDeVoz = async original => (await usarFfmpeg(original, {
  admite: ['audio'],
  extension: 'ogg',
  intentos: () => [{ opciones: ['-map', '0:a:0', '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k'] }]
})).datos
