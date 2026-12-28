import { basePackToCategories, searchCategories } from './baseEmojis'

const pack = {
  groups: [
    { id: 0, name: 'Rostos' },
    { id: 1, name: 'Bichos' }
  ],
  emojis: [
    { e: '😀', l: 'rosto risonho', k: ['feliz'], g: 0 },
    { e: '🐱', l: 'gato', g: 1 },
    { e: '👍', l: 'polegar para cima', k: ['joinha'], g: 0 }
  ]
}

describe('emojis padrão', () => {
  it('uma categoria por grupo do pacote, depois dos frequentes', () => {
    const categories = basePackToCategories(pack)
    expect(categories.map((c) => c.name)).toEqual(['Frequentes', 'Rostos', 'Bichos'])
    expect(categories[1].items.map((i) => i.emoji)).toEqual(['😀', '👍'])
  })

  it('a busca ignora acento e maiúscula, não repete e para no limite', () => {
    const categories = basePackToCategories(pack)
    expect(searchCategories(categories, ' GATO ').flatMap((c) => c.items.map((i) => i.emoji))).toEqual(['🐱'])
    expect(searchCategories(categories, 'joinha').flatMap((c) => c.items.map((i) => i.emoji))).toEqual(['👍'])
    expect(searchCategories(categories, 'o', 2).flatMap((c) => c.items)).toHaveLength(2)
    expect(searchCategories(categories, '')).toBe(categories)
  })
})
