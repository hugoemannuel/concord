import { colorAt, inkRuns, nameGraphemes, type Stops } from './nameInk'

const redToBlue: Stops = [
  [0, '#ff0000'],
  [1, '#0000ff']
]

describe('degradê do nome', () => {
  it('mistura as cores pela posição e se repete depois do fim', () => {
    expect(colorAt(redToBlue, 0)).toBe('#ff0000')
    expect(colorAt(redToBlue, 0.5)).toBe('#800080')
    expect(colorAt(redToBlue, 1)).toBe('#0000ff')
    expect(colorAt(redToBlue, 1.5)).toBe('#800080')
  })

  it('uma cor por letra, da primeira à última', () => {
    expect(inkRuns('Ana', redToBlue)).toEqual([
      { text: 'A', color: '#ff0000' },
      { text: 'n', color: '#800080' },
      { text: 'a', color: '#0000ff' }
    ])
  })

  it('letras vizinhas da mesma cor ficam juntas e o texto não muda', () => {
    const flat: Stops = [
      [0, '#112233'],
      [1, '#112233']
    ]
    expect(inkRuns('Ana Bia', flat)).toEqual([{ text: 'Ana Bia', color: '#112233' }])
    expect(
      inkRuns('Zé 👍🏽!', redToBlue)
        .map((r) => r.text)
        .join('')
    ).toBe('Zé 👍🏽!')
  })

  it.each([true, false])('emoji com tom de pele e acento combinado contam como uma letra (com Segmenter: %s)', (native) => {
    const original = Intl.Segmenter
    if (!native) Object.defineProperty(Intl, 'Segmenter', { value: undefined, configurable: true, writable: true })
    if (!native) delete (Intl as { Segmenter?: unknown }).Segmenter
    expect(nameGraphemes('e\u0301👍🏽👨‍👩‍👧a')).toEqual(['e\u0301', '👍🏽', '👨‍👩‍👧', 'a'])
    Object.defineProperty(Intl, 'Segmenter', { value: original, configurable: true, writable: true })
  })
})
