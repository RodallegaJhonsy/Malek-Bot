import { comprimir, miniaturaDeVideo } from '../../utilidades/compresion.js'
import { buscarMedio, descargar } from '../../utilidades/multimedia.js'

const PESO_MAXIMO = 100 * 1024 * 1024
const AVISAR_DESDE = 5 * 1024 * 1024
const peso = n => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)

export default {
  nombre: 'comprimir',
  alias: ['bajarpeso', 'zip'],
  emoji: '📦',
  descripcion: 'Baja el peso de fotos, videos, PDF y otros archivos',
  uso: '[fuerte]',
  segundosMaximos: 1800,

  async ejecutar({ sock, msg, datos, responder, fallar, frase }) {
    const medio = buscarMedio(msg)
    if (!medio || medio.tipo === 'sticker') fallar(frase('comprimir.sinArchivo'))
    const original = await descargar(sock, medio, PESO_MAXIMO)
    if (original.length > AVISAR_DESDE) await responder(frase('comprimir.paciencia', { peso: peso(original.length) }), 'que espere')

    const nombre = (medio.info.fileName || medio.tipo).replace(/[\\/:*?"<>|\p{Cc}]/gu, '_').slice(-100)
    const r = await comprimir(original, nombre, /^(fuerte|max)/i.test(datos[0] ?? '') ? 'fuerte' : 'normal')

    const caption = frase('comprimir.listo', {
      antes: peso(original.length),
      despues: peso(r.datos.length),
      ahorro: Math.round((1 - r.datos.length / original.length) * 100)
    })
    // Vuelve de la misma forma en que llegó: foto como foto, archivo como archivo
    const envio =
      medio.tipo === 'image' && r.clase === 'imagen' ? { image: r.datos, caption }
      : medio.tipo === 'video' && r.clase === 'video' ? { video: r.datos, caption, jpegThumbnail: await miniaturaDeVideo(r.datos).catch(() => undefined) }
      : { document: r.datos, fileName: r.nombre, mimetype: r.mimetype, caption }
    await responder(envio, `${peso(original.length)} -> ${peso(r.datos.length)}`)
  }
}
