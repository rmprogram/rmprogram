import { expect, test } from 'vitest'
import { realBrand } from './brands.ts'

test('reconoce marcas que existen, con mayúsculas, acentos o en medio de una frase', () => {
  for (const text of ['Moto Yamaha azul', 'una KAWASAKI verde', 'tanque estilo honda', 'zapatillas de Nike', 'Vaso de Coca-Cola', 'coca cola con hielo', 'Citroën clásico', 'Harley Davidson en la ruta']) {
    expect(realBrand(text), text).toBeTruthy()
  }
})

test('no confunde palabras comunes ni marcas inventadas', () => {
  for (const text of ['un puma en la roca', 'jaguar entre hojas', 'fuerte y honda respiración', 'Moto Kaventa roja', 'manzana sobre la mesa', 'corona de flores', 'bicicleta fordista', 'olas en la playa honda']) {
    expect(realBrand(text), text).toBeUndefined()
  }
})
