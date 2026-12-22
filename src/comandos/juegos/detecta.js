import { abrirPartida, crearMarcador, exigirCupo, leerContenido, mezclar, nivelPedido } from '../../nucleo/juegos.js'
import { premiarPodio } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, dibujarSvg, escrito, leerDibujos, pantalla } from '../../utilidades/dibujo.js'

const NIVELES = { facil: { lado: 4, diferencias: 3, segundos: 75 }, dificil: { lado: 5, diferencias: 5, segundos: 110 } }
const COLUMNAS = 'ABCDE'
const PANEL = 320
const casillaDe = (t, lado) => {
  const r = /^\s*(?:([a-e])\s*([1-5])|([1-5])\s*([a-e]))\s*$/i.exec(t)
  if (!r) return undefined
  const c = COLUMNAS.indexOf((r[1] ?? r[4]).toUpperCase()), f = Number(r[2] ?? r[3]) - 1
  return c < lado && f < lado ? f * lado + c : undefined
}

// Los dibujos se pintan una sola vez; después solo se agregan los círculos encima
async function pintarPaneles(izquierda, derecha, lado) {
  const dibujos = await leerDibujos([...new Set([...izquierda, ...derecha])].map(n => `${n}.jpg`))
  const t = PANEL / lado
  const panel = (lista, x0) => lista.map((n, i) =>
    `<image x="${x0 + (i % lado) * t + 2}" y="${Math.floor(i / lado) * t + 2}" width="${t - 4}" height="${t - 4}" href="data:image/jpeg;base64,${Buffer.from(dibujos[`${n}.jpg`]).toString('base64')}"/>`).join('')
  const png = await dibujarSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1320" height="640" viewBox="0 0 660 320">${panel(izquierda, 0)}${panel(derecha, 340)}</svg>`)
  return `<image x="40" y="140" width="660" height="320" href="data:image/png;base64,${png.toString('base64')}"/>`
}

export default {
  nombre: 'detecta',
  alias: ['diferencias', 'compara'],
  emoji: '👀',
  descripcion: 'Encuentren las diferencias entre los cuadros',
  uso: '[facil | dificil]',

  async ejecutar(ctx) {
    const { sock, chat, texto, responder, frase } = ctx
    exigirCupo(chat, 'grupo')
    const nivel = nivelPedido(texto, 60)
    const { lado, diferencias, segundos } = NIVELES[nivel]
    const objetos = mezclar((await leerContenido('objetos')).map(o => o.dibujo))
    const izquierda = objetos.slice(0, lado * lado)
    const distintas = mezclar(izquierda.map((_, i) => i)).slice(0, diferencias)
    const derecha = izquierda.map((o, i) => (distintas.includes(i) ? objetos[lado * lado + distintas.indexOf(i)] : o))
    const paneles = await pintarPaneles(izquierda, derecha, lado)
    const halladas = new Set()
    const marcador = crearMarcador()

    const t = PANEL / lado
    const dibujar = final => pantalla('Detecta las diferencias', 490, paneles + [40, 380].map(x0 =>
      Array.from({ length: lado }, (_, i) => escrito(COLUMNAS[i], x0 + (i + 0.5) * t, 132, 24)).join('') +
      distintas.filter(i => final || halladas.has(i)).map(i =>
        `<rect x="${x0 + (i % lado) * t + 4}" y="${140 + Math.floor(i / lado) * t + 4}" width="${t - 8}" height="${t - 8}" rx="10" fill="none" stroke="${halladas.has(i) ? COLOR.bien : COLOR.mal}" stroke-width="8"/>`).join('')).join('') +
      Array.from({ length: lado }, (_, i) => escrito(i + 1, 22, 140 + (i + 0.5) * t + 9, 24)).join(''))
    const imagen = async (clave, final, variables) => ({
      image: await dibujar(final), mimetype: 'image/png',
      caption: frase(`juegos.${clave}`, { total: diferencias, faltan: diferencias - halladas.size, segundos, nivel: frase(`juegos.niveles.${nivel}`), podio: marcador.podio(), ...variables })
    })
    const partida = abrirPartida(chat, 'grupo', {
      segundos,
      sueltas: t => casillaDe(t, lado) !== undefined,
      rendir: () => imagen('detectaFin', true),
      alVencer: async () => sock.sendMessage(chat, await imagen('detectaFin', true)),
      async alResponder(r) {
        const casilla = casillaDe(r.texto, lado)
        if (casilla === undefined) return
        if (halladas.has(casilla)) return r.reaccionar('repetido')
        if (!distintas.includes(casilla)) return r.reaccionar('error')
        halladas.add(casilla)
        marcador.sumar(r)
        const faltan = diferencias - halladas.size
        consola.resultado('exito', 'juegos/detecta', `${r.usuario} encontró una, faltan ${faltan}`)
        if (!faltan) partida.terminar()
        await r.reaccionar('exito')
        partida.escuchar(await r.responder(await imagen(faltan ? 'detectaSigue' : 'detectaGano', false, { usuario: r.usuario, premio: faltan ? '' : await premiarPodio(ctx, marcador, 'detecta', { nivel }) })))
      }
    })
    try {
      const donde = distintas.map(i => `${COLUMNAS[i % lado]}${Math.floor(i / lado) + 1}`).join(', ')
      partida.escuchar(await responder(await imagen('detecta'), `diferencias en ${donde}`))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
