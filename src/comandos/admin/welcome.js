import { configurarSaludo } from '../../nucleo/moderacion.js'

export default {
  nombre: 'welcome',
  alias: ['bienvenida'],
  emoji: '👋',
  descripcion: 'Saluda a quien entra al grupo',
  uso: '[on | off | normal | texto]',
  permiso: 'admin',
  ejecutar: ctx => configurarSaludo(ctx, 'welcome')
}
