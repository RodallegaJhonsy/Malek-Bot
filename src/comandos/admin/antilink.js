import { guardarReglas, reglasDe } from '../../nucleo/moderacion.js'

const MODOS = { on: 'todos', todos: 'todos', grupos: 'grupos', off: '' }

export default {
  nombre: 'antilink',
  alias: ['antienlaces'],
  emoji: '🔗',
  descripcion: 'Borra los enlaces y advierte a quien los envía',
  uso: '[on | grupos | off]',
  permiso: 'admin',
  botAdmin: true,

  async ejecutar({ chat, texto, responder, fallar, frase }) {
    const reglas = reglasDe(chat)
    if (texto) {
      const modo = MODOS[texto.toLowerCase()]
      if (modo === undefined) fallar(frase('moderacion.antilinkUso'))
      reglas.antilink = modo
      await guardarReglas()
    }
    const estado = frase(`moderacion.${{ todos: 'antilinkTodos', grupos: 'antilinkGrupos' }[reglas.antilink] ?? 'apagado'}`)
    await responder(frase('moderacion.antilink', { estado }), `antilink: ${reglas.antilink || 'apagado'}`)
  }
}
