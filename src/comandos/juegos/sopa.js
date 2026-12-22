import { abrirPartida, azar, crearMarcador, elegir, exigirCupo, leerContenido, mezclar, sinRepetir } from '../../nucleo/juegos.js'
import { premiarPodio } from '../../nucleo/progreso.js'
import * as consola from '../../utilidades/consola.js'
import { COLOR, escrito, pantalla } from '../../utilidades/dibujo.js'
import { sinTildes } from '../../utilidades/textos.js'

const LADO = 11
const PALABRAS = 6
const MINUTOS = 4
const DIRECCIONES = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1]]
const RELLENO = 'aaaaeeeeooosssrrnnnidlctumpbgvhqfzjñ'
const TRAZOS = ['#2fa35b', '#3e7bfa', '#e08a1e', '#8e5bd9', '#e5484d', '#17a2a2']

// Acomoda las palabras en el cuadro; si alguna no cabe, empieza otra vez
function armar(palabras) {
  for (;;) {
    const cuadro = Array.from({ length: LADO }, () => Array(LADO).fill(''))
    const puestas = palabras.map(palabra => {
      const letras = [...sinTildes(palabra)]
      for (let i = 0; i < 200; i++) {
        const [dx, dy] = elegir(DIRECCIONES)
        const x = azar(LADO), y = azar(LADO)
        const casillas = letras.map((l, k) => ({ l, x: x + dx * k, y: y + dy * k }))
        if (!casillas.every(c => cuadro[c.y]?.[c.x] === '' || cuadro[c.y]?.[c.x] === c.l)) continue
        for (const c of casillas) cuadro[c.y][c.x] = c.l
        return { palabra, limpia: letras.join(''), de: casillas[0], a: casillas.at(-1) }
      }
      return undefined
    })
    if (puestas.every(Boolean)) {
      return { cuadro: cuadro.map(f => f.map(l => l || elegir([...RELLENO]))), puestas }
    }
  }
}

const centro = n => 360 + (n - (LADO - 1) / 2) * 60
function dibujar({ cuadro, puestas }, final) {
  const trazos = puestas.map((p, i) => (p.dueno || final
    ? `<line x1="${centro(p.de.x)}" y1="${centro(p.de.y) + 90}" x2="${centro(p.a.x)}" y2="${centro(p.a.y) + 90}" stroke="${p.dueno ? TRAZOS[i] : COLOR.apagado}" stroke-width="46" stroke-linecap="round" opacity="0.85"/>` : '')).join('')
  const letras = cuadro.flatMap((f, y) => f.map((l, x) => escrito(l.toUpperCase(), centro(x), centro(y) + 103, 36))).join('')
  return pantalla('Sopa de letras', 810, `<rect x="24" y="108" width="672" height="684" rx="26" fill="${COLOR.ficha}"/>${trazos}${letras}`)
}

async function escoger(chat) {
  const listas = (await leerContenido('categorias')).map(c => {
    const sirven = c.palabras.filter(p => /^[a-zñ]{3,10}$/.test(sinTildes(p)))
    // Ninguna palabra puede estar dentro de otra: habría dos lugares para marcar
    const unicas = sirven.filter(p => !sirven.some(o => o !== p && sinTildes(o).includes(sinTildes(p))))
    return { que: c.que, palabras: unicas }
  }).filter(c => c.palabras.length >= PALABRAS)
  const tema = await sinRepetir(chat, 'sopa', listas, c => c.que)
  return { que: tema.que, palabras: mezclar(tema.palabras).slice(0, PALABRAS) }
}

export default {
  nombre: 'sopa',
  alias: ['sopadeletras', 'buscar'],
  emoji: '🔡',
  descripcion: 'Encuentren las palabras ocultas',

  async ejecutar(ctx) {
    const { sock, chat, responder, frase } = ctx
    exigirCupo(chat, 'grupo')
    const { que, palabras } = await escoger(chat)
    const sopa = armar(palabras)
    const marcador = crearMarcador()
    const lista = final => sopa.puestas.map(p => p.dueno ? `✅ ~${p.palabra}~  ${p.dueno}` : final ? `▫️ ${p.palabra}`
      : `🔎 ${p.palabra[0].toUpperCase()}${'▢'.repeat(p.palabra.length - 1)}`).join('\n')
    const imagen = async (clave, variables, final) => ({
      image: await dibujar(sopa, final), mimetype: 'image/png',
      caption: frase(`juegos.${clave}`, { que, lista: lista(final), minutos: MINUTOS, podio: marcador.podio(), ...variables })
    })
    const buscar = t => sopa.puestas.find(p => p.limpia === sinTildes(t))

    const partida = abrirPartida(chat, 'grupo', {
      segundos: MINUTOS * 60,
      sueltas: t => !!buscar(t),
      rendir: () => imagen('sopaTiempo', {}, true),
      alVencer: async () => sock.sendMessage(chat, await imagen('sopaTiempo', {}, true)),
      async alResponder(r) {
        const p = buscar(r.texto)
        if (!p) return r.reaccionar('error')
        if (p.dueno) return r.reaccionar('repetido')
        p.dueno = r.usuario
        marcador.sumar(r)
        const faltan = sopa.puestas.filter(x => !x.dueno).length
        consola.resultado('exito', 'juegos/sopa', `${r.usuario} encontró ${p.palabra}, faltan ${faltan}`)
        if (!faltan) partida.terminar() // el reloj no se renueva: los minutos son para toda la sopa
        await r.reaccionar('exito')
        partida.escuchar(await r.responder(await imagen(faltan ? 'sopaSigue' : 'sopaGano', { usuario: r.usuario, palabra: p.palabra, faltan, premio: faltan ? '' : await premiarPodio(ctx, marcador, 'sopa') })))
      }
    })
    try {
      partida.escuchar(await responder(await imagen('sopa'), `sopa con ${palabras.join(', ')}`))
      partida.renovar()
    } catch (e) {
      partida.terminar()
      throw e
    }
  }
}
