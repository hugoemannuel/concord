import { fetchMyEmojis } from '../api/emojis'
import { useCustomEmojisStore } from './customEmojisStore'

jest.mock('../api/emojis', () => ({ fetchMyEmojis: jest.fn() }))

beforeEach(() => useCustomEmojisStore.setState(useCustomEmojisStore.getInitialState()))

describe('customEmojisStore', () => {
  it('carrega e guarda; falha mantém o que tinha', async () => {
    jest.mocked(fetchMyEmojis).mockResolvedValueOnce([{ server_id: 's1', server_name: 'Um', emojis: [] }])
    await useCustomEmojisStore.getState().load()
    expect(useCustomEmojisStore.getState().groups).toHaveLength(1)
    jest.mocked(fetchMyEmojis).mockRejectedValueOnce(new Error('rede'))
    await useCustomEmojisStore.getState().load()
    expect(useCustomEmojisStore.getState().groups).toHaveLength(1)
  })
})
