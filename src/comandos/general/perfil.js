import { jidDecode, jidNormalizedUser } from 'baileys'
import { buscarFicha, economia, fichaDe, nivelDe, puestoDe, rangoDe, textoDeRango, xpParaNivel } from '../../nucleo/progreso.js'
import { COLOR, dibujarSvg, escaparSvg, FUENTE } from '../../utilidades/dibujo.js'
import { paisDe, telefonoOculto } from '../../utilidades/paises.js'
import { buscarPersonas } from '../../utilidades/personas.js'

const MAXIMO_FOTO = 2 * 1024 * 1024
const ids = p => [p.id, p.lid, p.phoneNumber].filter(Boolean).map(jidNormalizedUser)
// La fuente no tiene emojis ni letras de otros alfabetos: se quitan para que no salgan cuadritos
const paraDibujo = t => (t.normalize('NFC').replace(/[^\p{Script=Latin}\d\s.,'!?¿¡&()_-]/gu, '').replace(/\s+/g, ' ').trim() || 'Jugador')
const numeroDe = lista => jidDecode(lista.find(id => id.endsWith('@s.whatsapp.net')))?.user
const miles = n => n.toLocaleString('es-CO')
// La fuente no trae vocales con raya (ō, ū): en la imagen salen sin ella
const sinRaya = t => t.normalize('NFD').replace(/\u0304/g, '').normalize('NFC')

async function foto(sock, lista) {
  for (const id of lista) {
    try {
      const url = await sock.profilePictureUrl(id, 'image')
      if (!url) continue
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) })
      const datos = Buffer.from(await r.arrayBuffer())
      if (r.ok && datos.length < MAXIMO_FOTO) return datos
    } catch {} // foto privada o sin foto: se usa la inicial
  }
  return undefined
}

async function tarjeta({ nombre, imagen, f, rango, puesto }) {
  const nivel = nivelDe(f.xp)
  const desde = xpParaNivel(nivel), hasta = xpParaNivel(nivel + 1)
  const avance = Math.max(0.02, (f.xp - desde) / (hasta - desde))
  const limpio = paraDibujo(nombre).slice(0, 22)
  const avatar = imagen
    ? `<image x="40" y="40" width="200" height="200" preserveAspectRatio="xMidYMid slice" clip-path="url(#c)" href="data:image/${imagen[0] === 0x89 ? 'png' : 'jpeg'};base64,${imagen.toString('base64')}"/>`
    : `<circle cx="140" cy="140" r="100" fill="#3e7bfa"/><text x="140" y="175" text-anchor="middle" font-family="${FUENTE}" font-size="100" fill="white">${escaparSvg(limpio[0].toUpperCase())}</text>`
  const caja = (x, titulo, valor, color) => `<rect x="${x}" y="300" width="200" height="110" rx="22" fill="${COLOR.ficha}" stroke="${COLOR.borde}" stroke-width="3"/>` +
    `<text x="${x + 100}" y="345" text-anchor="middle" font-family="${FUENTE}" font-size="24" fill="#9aa0b4">${titulo}</text>` +
    `<text x="${x + 100}" y="392" text-anchor="middle" font-family="${FUENTE}" font-size="40" fill="${color}">${escaparSvg(valor)}</text>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="450" viewBox="0 0 720 450">
    <defs><clipPath id="c"><circle cx="140" cy="140" r="100"/></clipPath></defs>
    <rect width="720" height="450" fill="${COLOR.fondo}"/>
    <circle cx="140" cy="140" r="108" fill="${COLOR.casi}"/>${avatar}
    <text x="270" y="105" font-family="${FUENTE}" font-size="${Math.min(50, 740 / limpio.length)}" fill="white">${escaparSvg(limpio)}</text>
    <rect x="270" y="125" width="${36 + rango.nombre.length * 17}" height="44" rx="22" fill="${rango.dueno ? COLOR.casi : COLOR.bien}"/>
    <text x="288" y="157" font-family="${FUENTE}" font-size="28" fill="white">${escaparSvg(sinRaya(rango.nombre).toUpperCase())}</text>
    <text x="270" y="210" font-family="${FUENTE}" font-size="28" fill="white">NIVEL ${nivel}</text>
    <text x="680" y="210" text-anchor="end" font-family="${FUENTE}" font-size="22" fill="#9aa0b4">${miles(f.xp)} / ${miles(hasta)} XP</text>
    <rect x="270" y="225" width="410" height="26" rx="13" fill="${COLOR.ficha}"/>
    <rect x="270" y="225" width="${Math.round(410 * avance)}" height="26" rx="13" fill="${COLOR.casi}"/>
    ${caja(30, 'MONEDAS', miles(f.monedas), COLOR.casi)}${caja(260, 'VICTORIAS', miles(f.victorias), COLOR.bien)}${caja(490, 'PUESTO', puesto ? `#${puesto}` : '-', '#3e7bfa')}
  </svg>`
  return dibujarSvg(svg)
}

export default {
  nombre: 'perfil',
  alias: ['profile', 'yo', 'nivel'],
  emoji: '🪪',
  descripcion: 'Tu nivel, monedas, victorias y rango (o el de alguien)',
  uso: '[@persona]',
  soloGrupo: true,

  async ejecutar({ sock, msg, chat, datos, usuario, ids: mios, frase, fallar, responder, datosGrupo, ajustes }) {
    const gente = (await datosGrupo())?.participants ?? []
    const otro = buscarPersonas(gente, msg, datos)[0]
    if (!otro && datos.some(d => d.startsWith('@'))) fallar(frase('progreso.noEsta'))
    const yo = gente.find(p => ids(p).some(id => mios.map(jidNormalizedUser).includes(id)))
    const lista = otro ? ids(otro) : [...new Set([...mios.map(jidNormalizedUser), ...(yo ? ids(yo) : [])])]
    const guardada = buscarFicha(chat, lista)
    const nombre = otro ? guardada?.nombre ?? `@${jidDecode(otro.id)?.user}` : usuario
    const f = fichaDe(chat, lista, otro ? undefined : usuario) // junta su número y su LID en la misma ficha
    if (!otro) f.nombre = usuario

    const rango = rangoDe(f)
    const numero = numeroDe(lista)
    const pais = paisDe(numero)
    const imagen = await foto(sock, lista)
    const png = await tarjeta({ nombre, imagen, f, rango, puesto: f.xp ? puestoDe(chat, f) : 0 })

    const cuantas = rango.siguiente - f.victorias
    const faltan = rango.dueno ? frase('progreso.rangoDueno') : rango.siguiente === undefined ? frase('progreso.rangoMaximo') : frase(cuantas === 1 ? 'progreso.faltaUna' : 'progreso.faltanVictorias', { faltan: cuantas, rango: rango.siguienteNombre })
    await responder({
      image: png, mimetype: 'image/png',
      caption: frase('progreso.perfil', {
        nombre, rango: textoDeRango(rango), faltan,
        nivel: nivelDe(f.xp), xp: miles(f.xp),
        monedas: miles(f.monedas), ganadas: miles(f.ganadas), victorias: miles(f.victorias),
        hoy: f.hoy.victorias, maximo: economia().victoriasPorDia,
        telefono: numero ? telefonoOculto(numero, ajustes.telefonoCompletoEnPerfil) : frase('progreso.numeroOculto'),
        pais: pais ? `${pais.bandera} ${pais.nombre}` : frase('progreso.paisDesconocido')
      }),
      ...(otro ? { mentions: [otro.id] } : {})
    }, `perfil de ${nombre}`)
  }
}
