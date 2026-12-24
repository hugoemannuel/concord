import { act, fireEvent, render, screen } from '@testing-library/react-native'

import { PublishSheet } from './PublishSheet'

const mockSubmit = jest.fn()
jest.mock('../hooks/usePublishForm', () => ({
  usePublishForm: () => ({
    draft: { kind: 'vagas', serverId: 'toca', channelId: 'c1', game: 'CS2', note: '', date: '2026-12-20', time: '20:00', teamSize: 5, filled: 0 },
    set: jest.fn(),
    voiceChannels: [],
    textChannels: [],
    error: null,
    sending: false,
    submit: mockSubmit
  })
}))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

describe('PublishSheet', () => {
  it('publica e devolve a partida; sem partida (erro) não fecha', async () => {
    mockSubmit.mockResolvedValueOnce({ id: 'm9' }).mockResolvedValueOnce(null)
    const onPublished = jest.fn()
    await render(<PublishSheet servers={[{ id: 'toca', name: 'Toca', owner_id: 'ana' }]} onClose={jest.fn()} onPublished={onPublished} />)
    await fireEvent.press(screen.getByText('Publicar vagas'))
    await act(async () => {})
    expect(onPublished).toHaveBeenCalledWith({ id: 'm9' })
    await fireEvent.press(screen.getByText('Publicar vagas'))
    await act(async () => {})
    expect(onPublished).toHaveBeenCalledTimes(1)
  })
})
