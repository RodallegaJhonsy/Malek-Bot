// Revisa todo sin conectarse a WhatsApp. Uso: npm run revisar
// Con --motor solo revisa que el motor cargue (lo usa el bot antes de reiniciarse).
const soloMotor = process.argv.includes('--motor')
const errores = []
const probar = async (nombre, accion) => {
  try { return await accion() } catch (e) { errores.push(`${nombre}: ${e.message}`) }
}

for (const m of ['nucleo/conexion', 'nucleo/manejador', 'nucleo/recarga', 'nucleo/comandos', 'nucleo/agenda', 'nucleo/moderacion', 'nucleo/juegos', 'nucleo/retos', 'nucleo/duelo', 'nucleo/logos', 'nucleo/progreso', 'nucleo/control', 'utilidades/bitacora', 'utilidades/dibujo']) {
  await probar(`src/${m}.js`, () => import(`../src/${m}.js`))
}
const { cargarAjustes } = (await probar('ajustes', () => import('../src/utilidades/ajustes.js'))) ?? {}
const { cargarFrases } = (await probar('frases', () => import('../src/utilidades/frases.js'))) ?? {}
if (cargarAjustes) await probar('ajustes.json', cargarAjustes)
if (cargarFrases) await probar('mensajes.json', cargarFrases)

if (!soloMotor && !errores.length) {
  const { cargarComandos, comandos } = await import('../src/nucleo/comandos.js')
  errores.push(...(await cargarComandos()))
  for (const c of comandos.lista()) console.log(`✔ ${c.categoria}/${c.nombre}`)
  const { economia } = await import('../src/nucleo/progreso.js')
  const e = await probar('economia.json', economia)
  for (const juego of Object.keys(e?.juegos ?? {})) if (!comandos.buscar(juego)) errores.push(`economia.json: no hay un juego "${juego}"`)
  if (e && !e.rangos.every(([desde], i) => i ? desde > e.rangos[i - 1][0] : desde === 0)) errores.push('economia.json: los rangos deben empezar en 0 e ir de menor a mayor')
  if (e && !e.rangos.every(r => r.length === 4)) errores.push('economia.json: cada rango lleva [victorias, emoji, nombre, japonés]')
}
if (!soloMotor) {
  const { leerContenido } = await import('../src/nucleo/juegos.js')
  for (const nombre of ['banderas', 'idiomas', 'palabras', 'lugares', 'estimaciones', 'jeroglificos', 'definiciones', 'rapidez', 'logos', 'fotos', 'parecidos', 'emojis', 'canciones', 'pokemon']) await probar(`contenido/${nombre}.json`, () => leerContenido(nombre))
  for (const c of (await probar('contenido/canciones.json', () => leerContenido('canciones'))) ?? []) {
    if (!c.artista || !c.titulo || !Array.isArray(c.otros) || !['facil', 'dificil'].includes(c.nivel)) errores.push(`contenido/canciones.json: revisa "${c.titulo}"`)
  }
  for (const p of (await probar('contenido/trivia.json', () => leerContenido('trivia'))) ?? []) {
    const bien = p.pregunta && p.tema && ['facil', 'dificil'].includes(p.nivel) && new Set([p.correcta, ...(p.incorrectas ?? [])]).size === 4
    if (!bien) errores.push(`contenido/trivia.json: revisa la pregunta "${p.pregunta}"`)
  }
  for (const c of (await probar('contenido/conexiones.json', () => leerContenido('conexiones'))) ?? []) {
    if (!c.claves?.length || !(c.palabras?.length >= 5)) errores.push(`contenido/conexiones.json: "${c.respuesta}" necesita "claves" y 5 palabras`)
  }
  for (const c of (await probar('contenido/categorias.json', () => leerContenido('categorias'))) ?? []) {
    if (!c.familia || !c.que || !(c.palabras?.length >= 3)) errores.push(`contenido/categorias.json: revisa "${c.que}"`)
  }
  const { leerDibujos } = await import('../src/utilidades/dibujo.js')
  const dibujos = (await probar('recursos/dibujos.zip', () => leerDibujos())) ?? {}
  for (const o of (await probar('contenido/objetos.json', () => leerContenido('objetos'))) ?? []) {
    if (!dibujos[`${o.dibujo}.jpg`]) errores.push(`contenido/objetos.json: "${o.nombre}" usa un dibujo que no existe`)
  }
}
for (const e of errores) console.error(`✖ ${e}`)
if (!soloMotor) console.log(errores.length ? `\n${errores.length} por corregir.` : '\nTodo en orden.')
process.exit(errores.length ? 1 : 0)
