export default {
  // ── Lo que sale en el menú ───────────────────────
  nombre: 'NOMBRE',
  alias: [],                        // otros nombres: ['n', 'nom']
  emoji: '🔹',
  descripcion: 'Escribe aquí qué hace',
  uso: '',                          // lo que va después del nombre: '<texto>'

  // ── Reglas ───────────────────────────────────────
  permiso: 'todos',                 // 'todos' | 'admin' | 'dueno'
  soloGrupo: false,                 // true: no funciona en privado
  minimoDatos: 0,                   // palabras que hay que escribir después del comando

  // ── Lo que hace ──────────────────────────────────
  async ejecutar({ responder, fallar, texto, datos, usuario }) {
    // texto  = todo lo que escribieron después del comando
    // datos  = lo mismo, separado por palabras: datos[0], datos[1]...
    // fallar('motivo') detiene el comando, responde el motivo y reacciona con ❌
    await responder(`Hola, ${usuario}`)
  }
}
