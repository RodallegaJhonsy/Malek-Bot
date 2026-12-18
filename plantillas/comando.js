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
  botAdmin: false,                  // true: el bot necesita ser admin del grupo
  minimoDatos: 0,                   // palabras que hay que escribir después del comando
  // segundosMaximos: 120,          // solo si el comando es lento

  // ── Lo que hace ──────────────────────────────────
  async ejecutar({ responder, fallar, tarjeta, texto, datos, usuario }) {
    // texto  = todo lo que escribieron después del comando
    // datos  = lo mismo, separado por palabras: datos[0], datos[1]...
    // fallar('motivo') detiene el comando, lo explica en una tarjeta y reacciona con ❌
    // tarjeta(tipo, título, texto): tipos 'info', 'exito', 'error', 'permiso', 'aviso'
    await responder(tarjeta('info', 'Título', `Hola, ${usuario}`))
  }
}
