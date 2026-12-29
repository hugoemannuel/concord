import { trackGoneChannels } from './goneChannels'

const list = (...ids: string[]) => ids.map((id) => ({ id }))
const NONE = new Map<string, string>()

describe('trackGoneChannels', () => {
  it('guarda o canal que saiu da lista, com o servidor dele; os dos outros servidores ficam', () => {
    const before = { s1: list('c1', 'c2'), s2: list('c3') }
    expect([...trackGoneChannels(NONE, before, { ...before, s1: list('c2') })]).toEqual([['c1', 's1']])
  })

  it('primeira leitura e servidor esquecido não fecham nada', () => {
    expect(trackGoneChannels(NONE, {}, { s1: list('c1') }).size).toBe(0)
    expect(trackGoneChannels(NONE, { s1: list('c1') }, {}).size).toBe(0)
  })

  it('o canal que voltou a aparecer (o acesso voltou) deixa de contar', () => {
    const gone = new Map([['c1', 's1']])
    expect(trackGoneChannels(gone, { s1: list() }, { s1: list('c1') }).size).toBe(0)
  })
})
