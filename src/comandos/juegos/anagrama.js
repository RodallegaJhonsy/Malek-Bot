import { exigirLibre, leerContenido, mezclar, nivelPedido, rondaRapida, sinRepetir } from '../../nucleo/juegos.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'
import { sinTildes } from '../../utilidades/textos.js'

const SEGUNDOS = { facil: 30, dificil: 50 }
const COLORES = ['#e5484d', '#3e7bfa', '#2fa35b', '#e08a1e', '#8e5bd9']
const ordenadas = t => [...t].sort().join('')

function fichas(letras, resuelto) {
  const porFila = letras.length > 6 ? Math.ceil(letras.length / 2) : letras.length
  const filas = [letras.slice(0, porFila), letras.slice(porFila)].filter(f => f.length)
  const lado = Math.min(120, 660 / porFila - 12)
  return pantalla('Anagrama', 150 + filas.length * (lado + 14), filas.map((fila, f) => fila.map((l, i) => {
    const x = 360 + (i - (fila.length - 1) / 2) * (lado + 12)
    const y = 116 + f * (lado + 14)
    return `<rect x="${x - lado / 2}" y="${y}" width="${lado}" height="${lado}" rx="18" fill="${resuelto ? COLOR.bien : COLORES[(i + f * 2) % COLORES.length]}"/>${escrito(l.toUpperCase(), x, y + lado * 0.74, lado * 0.68)}`
  }).join('')).join(''))
}

export default {
  nombre: 'anagrama',
  alias: ['desordenada', 'letras'],
  emoji: '🔀',
  descripcion: 'Ordena las letras y descubre la palabra',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { sock, chat, texto, responder, frase } = ctx
    exigirLibre(chat)
    const nivel = nivelPedido(texto)
    const { secretas, validas } = await leerContenido('palabras')
    const largas = (await leerContenido('definiciones')).map(d => d.palabra).filter(p => p.length >= 7 && p.length <= 11)
    const palabra = await sinRepetir(chat, `anagrama-${nivel}`, nivel === 'facil' ? secretas.split(' ') : largas)
    const limpia = sinTildes(palabra)
    const existen = new Set(validas.split(' '))
    let letras
    do letras = mezclar([...limpia]); while (letras.join('') === limpia)

    const mismasLetras = t => ordenadas(sinTildes(t)) === ordenadas(limpia)
    const segundos = SEGUNDOS[nivel]
    const mitad = segundos / 2
    await rondaRapida(ctx, {
      nivel,
      segundos,
      sueltas: mismasLetras,
      respuesta: palabra,
      // Con las mismas letras puede salir otra palabra que también existe (roma, amor): vale igual
      acierta: t => mismasLetras(t) && (sinTildes(t) === limpia || existen.has(sinTildes(t))),
      preguntar: async () => [
        await responder({
          image: await fichas(letras), mimetype: 'image/png',
          caption: frase('juegos.anagrama', { segundos, letras: limpia.length, nivel: frase(`juegos.niveles.${nivel}`) })
        }, `anagrama de ${palabra}`)
      ],
      etapas: [{
        segundos: mitad,
        enviar: () => sock.sendMessage(chat, { text: frase('juegos.anagramaPista', { primera: limpia[0].toUpperCase(), ultima: limpia.at(-1).toUpperCase(), segundos: mitad }) })
      }],
      imagenFinal: () => fichas([...palabra], true)
    })
  }
}
