import { adivinaLogo } from '../../nucleo/logos.js'

export default {
  nombre: 'app',
  alias: ['apps', 'aplicacion'],
  emoji: '📱',
  descripcion: 'Adivina la aplicación por su logo pixelado',
  ejecutar: ctx => adivinaLogo(ctx, 'apps')
}
