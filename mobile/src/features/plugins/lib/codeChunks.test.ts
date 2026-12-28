import { codeChunks } from './codeChunks'

describe('codeChunks', () => {
  it('junta as linhas em pedaços sem perder nenhuma', () => {
    const code = Array.from({ length: 95 }, (_, i) => `linha ${i}`).join('\n')
    const chunks = codeChunks(code)
    expect(chunks).toHaveLength(4)
    expect(chunks.join('\n')).toBe(code)
  })

  it('linha compactada enorme vira vários pedaços pequenos', () => {
    const code = 'a'.repeat(5000)
    const chunks = codeChunks(code)
    expect(chunks.map((c) => c.length)).toEqual([2000, 2000, 1000])
    expect(chunks.join('')).toBe(code)
  })

  it('fim de linha do Windows não deixa sobra', () => {
    expect(codeChunks('a\r\nb')).toEqual(['a\nb'])
  })
})
