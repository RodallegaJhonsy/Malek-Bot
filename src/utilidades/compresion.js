import { Worker } from 'node:worker_threads'
import { FONDO_BLANCO } from './conversiones.js'
import { formatoDe, usarFfmpeg } from './ffmpeg.js'
import { Problema } from './problema.js'

const NIVELES = {
  normal: { foto: { lado: 2000, q: 5 }, video: { lado: 720, crf: 28, audio: '96k' }, audio: '64k' },
  fuerte: { foto: { lado: 1280, q: 10 }, video: { lado: 480, crf: 32, audio: '64k' }, audio: '40k' }
}
const MINUTOS_MAXIMOS = 10

// El lado corto baja hasta "lado"; el ancho y el alto deben ser pares
const reducirVideo = lado =>
  `scale='if(gt(iw,ih),-2,trunc(min(${lado},iw)/2)*2)':'if(gt(iw,ih),trunc(min(${lado},ih)/2)*2,-2)'`

export const fotoLiviana = async (original, { lado, q }) => (await usarFfmpeg(original, {
  aparte: true,
  admite: ['imagen'],
  extension: 'jpg',
  intentos: () => [{
    opciones: ['-vf', `scale='min(${lado},iw)':'min(${lado},ih)':force_original_aspect_ratio=decrease,format=rgba,${FONDO_BLANCO}`,
      '-frames:v', '1', '-c:v', 'mjpeg', '-pix_fmt', 'yuvj420p', '-q:v', String(q)]
  }]
})).datos

const videoLiviano = async (original, { lado, crf, audio }) => (await usarFfmpeg(original, {
  aparte: true,
  admite: ['video'],
  extension: 'mp4',
  segundosMaximos: MINUTOS_MAXIMOS * 60,
  intentos: () => [{
    opciones: ['-map', '0:v:0', '-map', '0:a:0?', '-vf', reducirVideo(lado), '-fpsmax', '30', '-c:v', 'libx264', '-preset', 'veryfast',
      '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', audio, '-ac', '2', '-movflags', '+faststart']
  }]
})).datos

const audioLiviano = async (original, tasa) => (await usarFfmpeg(original, {
  aparte: true,
  admite: ['audio'],
  extension: 'mp3',
  segundosMaximos: MINUTOS_MAXIMOS * 60,
  intentos: () => [{ opciones: ['-map', '0:a:0', '-vn', '-c:a', 'libmp3lame', '-b:a', tasa] }]
})).datos

// Los documentos se abren en un hilo aparte: un archivo enorme o dañado no congela ni tumba el bot
function documentoLiviano(original, nombre, foto) {
  return new Promise((listo, no) => {
    const hilo = new Worker(new URL('./compresion-documentos.js', import.meta.url), {
      workerData: { original, nombre, foto },
      resourceLimits: { maxOldGenerationSizeMb: 512 }
    })
    const reloj = setTimeout(() => { no(new Problema('comprimir.muyLento')); hilo.terminate() }, MINUTOS_MAXIMOS * 60_000)
    hilo.on('message', r => (r.clave ? no(new Problema(r.clave)) : listo({ ...r, datos: Buffer.from(r.datos) })))
    hilo.on('error', e => no(e.code === 'ERR_WORKER_OUT_OF_MEMORY' ? new Problema('comprimir.muyLento') : e))
    hilo.on('exit', () => { clearTimeout(reloj); no(new Problema('comprimir.danado')) }) // no hace nada si ya respondió
  })
}

// Vista previa de un video, para que WhatsApp no lo muestre en negro mientras descarga
export const miniaturaDeVideo = async video => (await usarFfmpeg(video, {
  aparte: true,
  admite: ['video'],
  extension: 'jpg',
  intentos: () => [{ opciones: ['-vf', 'scale=72:72:force_original_aspect_ratio=decrease', '-frames:v', '1', '-c:v', 'mjpeg', '-pix_fmt', 'yuvj420p', '-q:v', '8'] }]
})).datos.toString('base64')

async function reducir(original, nombre, nivel) {
  const { foto, video, audio } = NIVELES[nivel]
  const clase = formatoDe(original)?.clase
  const base = nombre.replace(/\.[^.]*$/, '')
  const r =
    clase === 'imagen' ? { datos: await fotoLiviana(original, foto), nombre: `${base}.jpg`, mimetype: 'image/jpeg' }
    : clase === 'video' ? { datos: await videoLiviano(original, video), nombre: `${base}.mp4`, mimetype: 'video/mp4' }
    : clase === 'audio' ? { datos: await audioLiviano(original, audio), nombre: `${base}.mp3`, mimetype: 'audio/mpeg' }
    : await documentoLiviano(original, nombre, foto)
  if (r.datos.length > original.length * 0.95) throw new Problema('comprimir.yaLiviano')
  return { ...r, clase: clase ?? 'documento' }
}

// De a uno, en una fila distinta a la de los stickers
let turno = Promise.resolve()
export function comprimir(original, nombre, nivel = 'normal') {
  const trabajo = turno.then(() => reducir(original, nombre, nivel))
  turno = trabajo.catch(() => {})
  return trabajo
}
