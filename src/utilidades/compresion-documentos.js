// Se ejecuta en un hilo aparte. Recibe un documento y devuelve una versión más liviana.
import { parentPort, workerData } from 'node:worker_threads'
import { unzipSync, zipSync } from 'fflate'
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib'
import { fotoLiviana } from './compresion.js'
import { formatoDe } from './ffmpeg.js'
import { Problema } from './problema.js'

const MAXIMO_ABIERTO = 300 * 1024 * 1024 // un ZIP pequeño puede esconder archivos gigantes
const FOTO_MINIMA = 20 * 1024

// Devuelve la foto más liviana, o nada si no valió la pena
async function encoger(foto, medidas) {
  const menor = await fotoLiviana(foto, medidas).catch(e => {
    if (e.clave === 'archivos.sinFfmpeg') throw e
  })
  return menor && menor.length < foto.length * 0.9 ? menor : undefined
}

// Ancho, alto y canales de un JPG
function leerJpg(b) {
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return
    const marca = b[i + 1]
    if (marca >= 0xc0 && marca <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marca)) {
      return { alto: b.readUInt16BE(i + 5), ancho: b.readUInt16BE(i + 7), canales: b[i + 9] }
    }
    i += 2 + b.readUInt16BE(i + 2)
  }
}

async function pdf(original, foto) {
  // Cambiar un PDF firmado digitalmente anula la firma
  if (original.includes('/ByteRange')) throw new Problema('comprimir.firmado')
  let doc
  try {
    doc = await PDFDocument.load(original, { updateMetadata: false })
    doc.getPageCount() // falla si el PDF está incompleto
  } catch (e) {
    throw new Problema(/encrypted/i.test(e.message) ? 'comprimir.protegido' : 'comprimir.danado')
  }
  const n = t => PDFName.of(t)
  for (const [ref, objeto] of doc.context.enumerateIndirectObjects()) {
    if (!(objeto instanceof PDFRawStream) || objeto.dict.get(n('Subtype')) !== n('Image')) continue
    if (objeto.dict.lookup(n('Filter'))?.toString().replace(/[[\]\s]/g, '') !== '/DCTDecode') continue
    if (objeto.dict.has(n('Decode')) || objeto.dict.has(n('Mask'))) continue
    const jpg = Buffer.from(objeto.contents)
    if (jpg.length < FOTO_MINIMA || leerJpg(jpg)?.canales !== 3) continue // solo fotos a color normales
    const menor = await encoger(jpg, foto)
    const medidas = menor && leerJpg(menor)
    if (!medidas) continue
    const dict = PDFDict.fromMapWithContext(new Map(objeto.dict.entries()), doc.context)
    dict.set(n('Width'), doc.context.obj(medidas.ancho))
    dict.set(n('Height'), doc.context.obj(medidas.alto))
    dict.set(n('Filter'), n('DCTDecode'))
    dict.delete(n('DecodeParms'))
    dict.delete(n('Length'))
    doc.context.assign(ref, PDFRawStream.of(dict, menor))
  }
  return Buffer.from(await doc.save({ useObjectStreams: true }))
}

// Word, PowerPoint y Excel son un ZIP con las fotos adentro
async function office(partes, foto) {
  for (const [ruta, datos] of Object.entries(partes)) {
    if (!/\/media\/[^/]+\.jpe?g$/i.test(ruta) || datos.length < FOTO_MINIMA) continue
    const b = Buffer.from(datos)
    if (formatoDe(b)?.lector !== 'jpeg_pipe') continue
    const menor = await encoger(b, foto)
    if (menor) partes[ruta] = menor
  }
  return Buffer.from(zipSync(partes, { level: 9 }))
}

const OFFICE = {
  'word/document.xml': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'ppt/presentation.xml': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'xl/workbook.xml': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
}

async function reducir({ original, nombre, foto }) {
  const b = Buffer.from(original)
  if (b.toString('latin1', 0, 1024).includes('%PDF-')) {
    return { datos: await pdf(b, foto), nombre, mimetype: 'application/pdf' }
  }
  if (b.toString('latin1', 0, 4) === 'PK\x03\x04') {
    let abierto = 0
    let partes
    try {
      partes = unzipSync(b, {
        filter: f => {
          abierto += f.originalSize
          if (abierto > MAXIMO_ABIERTO) throw new Problema('comprimir.muyLento')
          return true
        }
      })
    } catch (e) {
      throw e.clave ? e : new Problema('comprimir.danado')
    }
    const tipo = Object.keys(OFFICE).find(k => k in partes)
    if (tipo) return { datos: await office(partes, foto), nombre, mimetype: OFFICE[tipo] }
    throw new Problema('comprimir.yaLiviano') // ya es un ZIP
  }
  return { datos: Buffer.from(zipSync({ [nombre]: b }, { level: 9 })), nombre: `${nombre}.zip`, mimetype: 'application/zip' }
}

try {
  parentPort.postMessage(await reducir(workerData))
} catch (e) {
  if (!e.clave) throw e
  parentPort.postMessage({ clave: e.clave })
}
