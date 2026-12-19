import { adivinaLogo } from '../../nucleo/logos.js'

export default {
  nombre: 'marca',
  alias: ['marcas', 'logo'],
  emoji: '🏷️',
  descripcion: 'Adivina la marca por su logo pixelado',
  ejecutar: ctx => adivinaLogo(ctx, 'marcas')
}
