import { configurarSaludo } from '../../nucleo/moderacion.js'

export default {
  nombre: 'goodbye',
  alias: ['despedida'],
  emoji: '🚪',
  descripcion: 'Se despide de quien sale del grupo',
  uso: '[on | off | normal | texto]',
  permiso: 'admin',
  ejecutar: ctx => configurarSaludo(ctx, 'goodbye')
}
