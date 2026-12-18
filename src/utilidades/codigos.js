import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import * as lector from 'zxing-wasm/reader'
import * as escritor from 'zxing-wasm/writer'
import { usarFfmpeg } from './ffmpeg.js'

// La librería busca su motor en internet; aquí se le da el que ya está instalado
const preparar = async (modulo, archivo) => {
  const wasm = await readFile(fileURLToPath(import.meta.resolve(archivo)))
  modulo.prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.length) } })
}
let lectorListo, escritorListo

export async function crearQr(texto) {
  await (escritorListo ??= preparar(escritor, 'zxing-wasm/writer/zxing_writer.wasm'))
  const r = await escritor.writeBarcode(texto, { format: 'QRCode', scale: 14 })
  if (r.error || !r.image) throw new Error(r.error || 'No se pudo crear el QR')
  return Buffer.from(await r.image.arrayBuffer())
}

// Lee todos los códigos de una foto. Si no ve ninguno, prueba con otros tamaños.
export async function leerCodigos(foto) {
  await (lectorListo ??= preparar(lector, 'zxing-wasm/reader/zxing_reader.wasm'))
  for (const lado of [1600, 800, 2400]) {
    const { datos } = await usarFfmpeg(foto, {
      admite: ['imagen'],
      extension: 'png',
      intentos: () => [{ opciones: ['-vf', `scale=${lado}:${lado}:force_original_aspect_ratio=decrease,format=gray,pad=iw+80:ih+80:40:40:white`, '-frames:v', '1', '-c:v', 'png'] }]
    })
    const codigos = await lector.readBarcodes(new Uint8Array(datos), { tryHarder: true, tryRotate: true, tryInvert: true, maxNumberOfSymbols: 5 })
    const buenos = codigos.filter(c => c.isValid && c.text)
    if (buenos.length) return buenos.map(c => ({ texto: c.text, esQr: /qr/i.test(c.format) }))
  }
  return []
}
