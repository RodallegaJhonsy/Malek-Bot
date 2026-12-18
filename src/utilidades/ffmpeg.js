import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import * as consola from './consola.js'
import { Problema } from './problema.js'

const ejecutar = promisify(execFile)

// Reconoce el archivo por su contenido y no por lo que dice ser
export function formatoDe(b) {
  const letras = (i, n) => b.toString('latin1', i, i + n)
  if (b[0] === 0xff && b[1] === 0xd8) return { lector: 'jpeg_pipe', clase: 'imagen' }
  if (letras(1, 3) === 'PNG') return { lector: 'png_pipe', clase: 'imagen' }
  if (letras(0, 4) === 'RIFF' && letras(8, 4) === 'WEBP') return { lector: 'webp_pipe', clase: 'imagen' }
  if (letras(0, 4) === 'RIFF' && letras(8, 4) === 'AVI ') return { lector: 'avi', clase: 'video' }
  if (b.length > 4 && b.readUInt32BE(0) === 0x1a45dfa3) return { lector: 'matroska', clase: 'video' }
  if (letras(0, 4) === 'GIF8') return { lector: 'gif', clase: 'video' }
  if (letras(4, 4) === 'ftyp') return { lector: 'mov', clase: 'video' }
  if (letras(0, 4) === 'OggS') return { lector: 'ogg', clase: 'audio' }
  if (letras(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return { lector: 'mp3', clase: 'audio' }
}

async function convertir(original, { admite, extension, pesoMaximo = Infinity, intentos, segundosMaximos = 60 }) {
  const formato = formatoDe(original)
  if (!formato || !admite.includes(formato.clase)) throw new Problema('archivos.noSirve')
  const carpeta = await mkdtemp(join(tmpdir(), 'malek-'))
  try {
    const entrada = join(carpeta, 'entrada')
    const salida = join(carpeta, `salida.${extension}`)
    await writeFile(entrada, original)
    for (const { segundos, opciones } of intentos(formato.clase)) {
      await ejecutar('ffmpeg', [
        '-v', 'error', '-nostdin', '-y', '-protocol_whitelist', 'file',
        '-f', formato.lector, ...(segundos ? ['-t', String(segundos)] : []), '-i', entrada,
        '-map_metadata', '-1', ...opciones, salida
      ], { timeout: segundosMaximos * 1000 }).catch(e => {
        if (e.killed) throw new Problema('archivos.muyPesado')
        if (e.code === 'ENOENT') {
          consola.error('Falta ffmpeg. Termux: pkg install ffmpeg  |  Windows: winget install Gyan.FFmpeg')
          throw new Problema('archivos.sinFfmpeg')
        }
        if (/matches no streams/.test(e.stderr)) throw new Problema('archivos.sinSonido')
        consola.aviso(`ffmpeg no pudo con el archivo: ${consola.limpiar(e.stderr || e.message, 200)}`)
        throw new Problema('archivos.noSirve')
      })
      const datos = await readFile(salida)
      if (datos.length <= pesoMaximo) return { datos, clase: formato.clase }
    }
    throw new Problema('archivos.muyPesado')
  } finally {
    await rm(carpeta, { recursive: true, force: true }).catch(() => {})
  }
}

// De a uno: dos conversiones a la vez ahogan al teléfono.
// Con "aparte: true" no espera turno (lo usa la compresión, que tarda mucho y lleva su propia fila).
// "intentos" devuelve las opciones de ffmpeg, de mejor a peor calidad: se usa la primera que quepa en "pesoMaximo".
let turno = Promise.resolve()
export function usarFfmpeg(original, plan) {
  if (plan.aparte) return convertir(original, plan)
  const trabajo = turno.then(() => convertir(original, plan))
  turno = trabajo.catch(() => {})
  return trabajo
}
