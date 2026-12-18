// Un error esperado cuyo texto está en mensajes.json. Ejemplo: throw new Problema('archivos.muyPesado')
// El motor lo responde en una tarjeta, sin tratarlo como un fallo del código.
export class Problema extends Error {
  constructor(clave) {
    super(clave)
    this.clave = clave
  }
}
