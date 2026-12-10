import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useAppUpdateStore } from '../../appUpdate/store/appUpdateStore'
import { AnnouncementHost } from './AnnouncementHost'

const mockRead = jest.fn()
const mockMark = jest.fn()
jest.mock('../lib/seenAnnouncements', () => ({
  readSeenAnnouncements: () => mockRead(),
  markAnnouncementSeen: (id: string) => mockMark(id)
}))
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

beforeEach(() => {
  jest.clearAllMocks()
  mockRead.mockResolvedValue([])
  mockMark.mockResolvedValue(undefined)
  useAppUpdateStore.setState({ status: 'idle', offer: null })
})

describe('AnnouncementHost', () => {
  it('abre o anúncio pendente com os textos aprovados; Entendi grava e fecha', async () => {
    await render(<AnnouncementHost />)
    expect(await screen.findByText('Chegou o rank global de servidores')).toBeOnTheScreen()
    expect(screen.getByText(/Já vem ativado em todos os servidores, com nome e ícone visíveis\./)).toBeOnTheScreen()
    expect(screen.getByText(/Configurações do servidor › Rank global/)).toBeOnTheScreen()
    expect(screen.queryByText('Abrir configurações')).toBeNull()
    await act(async () => fireEvent.press(screen.getByText('Entendi')))
    expect(mockMark).toHaveBeenCalledWith('rank-global-servidores')
    expect(screen.queryByText('Chegou o rank global de servidores')).toBeNull()
  })

  it('Ver o rank grava e abre a aba Servidores', async () => {
    await render(<AnnouncementHost />)
    await act(async () => fireEvent.press(await screen.findByText('Ver o rank')))
    expect(mockMark).toHaveBeenCalledWith('rank-global-servidores')
    expect(mockPush).toHaveBeenCalledWith('/ranking?aba=servidores')
  })

  it('já visto: não abre', async () => {
    mockRead.mockResolvedValue(['rank-global-servidores'])
    await render(<AnnouncementHost />)
    await act(async () => {})
    expect(screen.queryByText('Chegou o rank global de servidores')).toBeNull()
  })

  it('com a atualização do APK na tela ou baixando, espera', async () => {
    useAppUpdateStore.setState({ status: 'downloading' })
    await render(<AnnouncementHost />)
    await act(async () => {})
    expect(screen.queryByText('Chegou o rank global de servidores')).toBeNull()
  })
})
