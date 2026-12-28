import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { enqueueMusicQuery } from '../../music/api/music'
import { fetchDirectLinks } from '../api/listeningLinks'
import { ListenAlsoSheet } from './ListenAlsoSheet'

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/listeningLinks', () => ({ fetchDirectLinks: jest.fn() }))
jest.mock('../../music/api/music', () => ({ enqueueMusicQuery: jest.fn() }))

const listening = { app: 'Spotify', title: 'Águas de Março', artist: 'Elis Regina', started_at: 0 }
const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
const onClose = jest.fn()
const show = () => render(<ListenAlsoSheet listening={listening} onClose={onClose} />)

beforeEach(() => {
  jest.clearAllMocks()
  useCallSessionStore.getState().reset()
  jest.mocked(fetchDirectLinks).mockResolvedValue({ deezer: 'https://www.deezer.com/track/1' })
})

describe('ListenAlsoSheet', () => {
  it('abre a faixa no serviço; sem link direto, a busca por ela', async () => {
    await show()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Ouvir no Deezer' }))
    await waitFor(() => expect(openURL).toHaveBeenCalledWith('https://www.deezer.com/track/1'))
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Ouvir no YouTube' }))
    await waitFor(() => expect(openURL).toHaveBeenLastCalledWith(expect.stringMatching(/^https:\/\/www\.youtube\.com\/results\?search_query=Elis%20Regina/)))
  })

  it('fora de uma chamada de servidor, explica por que a fila não está disponível', async () => {
    await show()
    expect(screen.getByRole('button', { name: 'Adicionar à fila do Maestro' })).toBeDisabled()
    expect(screen.getByText('Entre numa call de servidor para usar o Maestro.')).toBeOnTheScreen()
  })

  it('na chamada, põe na fila do Maestro; se o servidor recusar, avisa', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'v1', serverId: 's1', name: 'Geral' })
    jest.mocked(enqueueMusicQuery).mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce(undefined)
    await show()
    const press = () => fireEvent.press(screen.getByRole('button', { name: 'Adicionar à fila do Maestro' }))
    await press()
    expect(useToastStore.getState().current?.text).toBe('Não deu para adicionar à fila.')
    await press()
    expect(enqueueMusicQuery).toHaveBeenLastCalledWith('s1', 'Elis Regina - Águas de Março')
    expect(onClose).toHaveBeenCalled()
  })
})
