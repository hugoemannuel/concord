import { byteBudget, editedName, encodeWithin, planOutput, tooBigToEdit, type Encoding } from './encodePlan'
import { ORIGINAL, rotateRight } from './editState'

const MB = 1024 * 1024

describe('encodeWithin', () => {
  const run = (type: 'image/jpeg' | 'image/png', budget: number, sizes: number[]): Promise<Encoding & { size: number }> => {
    const encode = jest.fn((e: Encoding) => ({ ...e, size: sizes.shift()! }))
    return encodeWithin(type, budget, encode, (r) => r.size)
  }

  it('mantém o formato quando cabe', async () => {
    expect(await run('image/png', 10, [9])).toMatchObject({ type: 'image/png' })
    expect(await run('image/jpeg', 10, [10])).toMatchObject({ type: 'image/jpeg', quality: 0.92 })
  })

  it('PNG que incha vira WebP; JPEG que incha baixa a qualidade', async () => {
    expect(await run('image/png', 10, [40, 5])).toMatchObject({ type: 'image/webp' })
    expect(await run('image/jpeg', 10, [20, 12])).toMatchObject({ type: 'image/jpeg', quality: 0.85 })
  })

  it('nada coube: fica o menor', async () => {
    expect(await run('image/png', 10, [11, 30])).toMatchObject({ type: 'image/png', size: 11 })
  })
})

describe('byteBudget', () => {
  it('folga de 25%, mínimo de 512 KB e nunca acima do que vira arquivo', () => {
    expect(byteBudget(4 * MB)).toBe(5 * MB)
    expect(byteBudget(1000)).toBe(512 * 1024)
    expect(byteBudget(24 * MB)).toBe(25 * MB)
  })
})

describe('planOutput', () => {
  it('recorte pequeno sai no tamanho real, girado', () => {
    const state = { ...rotateRight(ORIGINAL), crop: { x: 0, y: 0, w: 0.5, h: 0.5 } }
    expect(planOutput({ width: 4000, height: 3000 }, state)).toEqual({
      image: { width: 3000, height: 4000 },
      crop: { x: 0, y: 0, w: 1500, h: 2000 },
      out: { width: 1500, height: 2000 },
      scale: 1
    })
  })

  it('foto de 200 MP sai com 4096 no lado maior; tira fina nunca some', () => {
    expect(planOutput({ width: 16320, height: 12240 }, ORIGINAL).out).toEqual({ width: 4096, height: 3072 })
    expect(planOutput({ width: 50000, height: 2 }, ORIGINAL).out).toEqual({ width: 4096, height: 1 })
  })
})

describe('editedName', () => {
  it('a extensão acompanha o formato gravado', () => {
    expect(editedName('praia.JPEG', 'image/jpeg')).toBe('praia.JPEG')
    expect(editedName('praia.v2.png', 'image/webp')).toBe('praia.v2.webp')
    expect(editedName('foto', 'image/jpeg')).toBe('foto.jpg')
    expect(editedName('', 'image/png')).toBe('imagem.png')
  })
})

describe('tooBigToEdit', () => {
  it('48 e 50 MP abrem; 108 e 200 MP não cabem na memória do celular', () => {
    expect(tooBigToEdit({ width: 8000, height: 6000 })).toBe(false)
    expect(tooBigToEdit({ width: 8160, height: 6120 })).toBe(false)
    expect(tooBigToEdit({ width: 12000, height: 9000 })).toBe(true)
    expect(tooBigToEdit({ width: 16320, height: 12240 })).toBe(true)
  })
})
