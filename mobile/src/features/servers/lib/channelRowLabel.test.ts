import type { Channel } from '../api/channels'
import { channelRowLabel } from './channelRowLabel'

const voice = { id: 'v1', name: 'resenha', type: 'voice', user_limit: 2 } as Channel

describe('channelRowLabel', () => {
  it('só o nome no canal sem limite', () => {
    expect(channelRowLabel({ ...voice, user_limit: 0 }, 3, false)).toBe('resenha')
    expect(channelRowLabel({ ...voice, type: 'text' }, 0, true)).toBe('resenha, silenciado')
  })

  it('diz que o canal é 18+', () => {
    expect(channelRowLabel({ ...voice, type: 'text', age_restricted: true }, 0, false)).toBe('resenha, canal para maiores de 18 anos')
  })

  it('diz a lotação e se está cheio', () => {
    expect(channelRowLabel(voice, 1, false)).toBe('resenha, 1 de 2 pessoas')
    expect(channelRowLabel(voice, 2, true)).toBe('resenha, 2 de 2 pessoas, cheio, silenciado')
  })
})
