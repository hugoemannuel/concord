import { customEmojiSections, messageToken, reactionToken } from './customEmojiSections'

const e = (id: string, name: string, server_id: string) => ({ id, name, server_id })
const groups = [
  { server_id: 's1', server_name: 'Um', emojis: [e('a', 'gato', 's1'), e('b', 'cachorro', 's1')] },
  { server_id: 's2', server_name: 'Dois', emojis: [e('c', 'gatinho', 's2')] },
  { server_id: 's3', server_name: 'Vazio', emojis: [] }
]

describe('customEmojiSections', () => {
  it('servidor atual primeiro; servidor sem emoji some', () => {
    expect(customEmojiSections(groups, 's2', '').map((s) => s.serverId)).toEqual(['s2', 's1'])
  })

  it('busca pelo nome, sem acento e sem os dois-pontos', () => {
    const found = customEmojiSections(groups, null, ':gat')
    expect(found.flatMap((s) => s.emojis.map((x) => x.id))).toEqual(['a', 'c'])
  })

  it('tokens iguais aos do desktop', () => {
    expect(messageToken({ id: 'a', name: 'gato' })).toBe('<:gato:a>')
    expect(reactionToken('a')).toBe('<:a>')
  })
})
