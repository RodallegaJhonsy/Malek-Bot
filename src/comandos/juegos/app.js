import { adivinaConPistas } from '../../nucleo/pistas.js'

export default {
  nombre: 'app',
  alias: ['apps', 'aplicacion'],
  emoji: '📱',
  descripcion: 'Adivina la aplicación con pistas',
  ejecutar: ctx => adivinaConPistas(ctx, 'apps')
}
