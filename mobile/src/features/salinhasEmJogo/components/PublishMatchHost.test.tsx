import { act, render, screen } from '@testing-library/react-native'
import { useServersStore } from '../../servers/store/serversStore'
import { usePublishMatchStore } from '../store/publishMatchStore'
import { PublishMatchHost } from './PublishMatchHost'

jest.mock('../../servers/api/channels', () => ({ listChannels: jest.fn().mockResolvedValue([]) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

beforeEach(() => {
  useServersStore.setState({ servers: [{ id: 'toca', name: 'Toca', owner_id: 'ana' }, { id: 'cla', name: 'Clã', owner_id: 'bia' }] })
  usePublishMatchStore.getState().close()
})

describe('PublishMatchHost', () => {
  it('fechado; pelo menu do servidor não pergunta qual; pela novidade, sim', async () => {
    await render(<PublishMatchHost />)
    expect(screen.toJSON()).toBeNull()
    await act(async () => usePublishMatchStore.getState().open('toca'))
    expect(screen.getByText('Publicar em Salinhas em Jogo')).toBeOnTheScreen()
    expect(screen.queryByText('Servidor')).toBeNull()
    await act(async () => usePublishMatchStore.getState().open())
    expect(screen.getByLabelText('Clã')).toBeOnTheScreen()
  })
})
