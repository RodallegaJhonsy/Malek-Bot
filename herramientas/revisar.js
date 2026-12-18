// Revisa todo sin conectarse a WhatsApp. Uso: npm run revisar
// Con --motor solo revisa que el motor cargue (lo usa el bot antes de reiniciarse).
const soloMotor = process.argv.includes('--motor')
const errores = []
const probar = async (nombre, accion) => {
  try { return await accion() } catch (e) { errores.push(`${nombre}: ${e.message}`) }
}

for (const m of ['nucleo/conexion', 'nucleo/manejador', 'nucleo/recarga', 'nucleo/comandos', 'utilidades/bitacora']) {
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
}
for (const e of errores) console.error(`✖ ${e}`)
if (!soloMotor) console.log(errores.length ? `\n${errores.length} por corregir.` : '\nTodo en orden.')
process.exit(errores.length ? 1 : 0)
