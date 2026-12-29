import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { openBrowserAsync } from 'expo-web-browser'
import { Keyboard } from 'react-native'
import { useAppUpdateStore } from '../../appUpdate/store/appUpdateStore'
import { useAuthStore, type User } from '../../auth/store/authStore'
import type { Aviso } from '../api/avisos'
import { useApoioStore } from '../../apoio/store/apoioStore'
import { useRetrospectivaStore } from '../../retrospectiva/store/retrospectivaStore'
import { useAvisosStore } from '../store/avisosStore'
import { AnnouncementHost } from './AnnouncementHost'

const mockRead = jest.fn()
const mockMark = jest.fn()
jest.mock('../lib/seenAnnouncements', () => ({
  readSeenAnnouncements: () => mockRead(),
  markAnnouncementSeen: (id: string) => mockMark(id)
}))
const mockFetchAvisos = jest.fn()
jest.mock('../api/avisos', () => ({ ...jest.requireActual('../api/avisos'), fetchAvisos: () => mockFetchAvisos() }))
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const account = (created_at?: string) => ({ id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co', created_at }) as User

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ status: 'signedIn', user: account('2026-01-01T12:00:00Z') })
  mockRead.mockResolvedValue([])
  mockMark.mockResolvedValue(undefined)
  mockFetchAvisos.mockResolvedValue({ announcements: [], can_manage: false })
  useAppUpdateStore.setState({ status: 'idle', offer: null })
  useRetrospectivaStore.setState(useRetrospectivaStore.getInitialState(), true)
  useApoioStore.getState().reset()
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

  it('retrospectiva aberta: vem antes dos outros; Ver a minha grava e abre, e o próximo espera', async () => {
    const show = jest.fn(async () => useRetrospectivaStore.setState({ loading: true }))
    useRetrospectivaStore.setState({ available: true, preview: false, year: 2026, show })
    await render(<AnnouncementHost />)
    expect(await screen.findByText('A sua retrospectiva está pronta')).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Ver a minha')))
    expect(show).toHaveBeenCalled()
    expect(mockMark).toHaveBeenCalledWith('retrospectiva-2026')
    expect(screen.queryByText('Chegou o rank global de servidores')).toBeNull()
  })

  it('campanha de apoio aberta: Quero apoiar grava, abre a janela e o próximo anúncio espera ela fechar', async () => {
    mockRead.mockResolvedValue(['rank-global-servidores'])
    const view = { open: true, closed: false, ends_at: null, top: [], my_position: 0, my_total_cents: 0, can_donate: true, blocked: '' as const }
    useApoioStore.setState({ view })
    await render(<AnnouncementHost />)
    await act(async () => fireEvent.press(await screen.findByText('Quero apoiar')))
    expect(mockMark).toHaveBeenCalledWith('campanha-apoio-coracao')
    expect(useApoioStore.getState().open).toBe(true)
    expect(screen.queryByText('A Salinha agora tem servidores de jogos')).toBeNull()
    await act(async () => useApoioStore.getState().hide())
    expect(screen.getByText('A Salinha agora tem servidores de jogos')).toBeOnTheScreen()
  })

  it('Ver o rank grava e abre a aba Servidores', async () => {
    await render(<AnnouncementHost />)
    await act(async () => fireEvent.press(await screen.findByText('Ver o rank')))
    expect(mockMark).toHaveBeenCalledWith('rank-global-servidores')
    expect(mockPush).toHaveBeenCalledWith('/ranking?aba=servidores')
  })

  it('depois do rank vem o dos servidores de jogos; Fechar grava o id dele', async () => {
    mockRead.mockResolvedValue(['rank-global-servidores'])
    await render(<AnnouncementHost />)
    expect(await screen.findByText('A Salinha agora tem servidores de jogos')).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Fechar')))
    expect(mockMark).toHaveBeenCalledWith('servidores-de-jogos')
  })

  it('depois dos servidores de jogos vem o do Cobbleverse; Fechar grava o id dele', async () => {
    mockRead.mockResolvedValue(['rank-global-servidores', 'servidores-de-jogos'])
    await render(<AnnouncementHost />)
    expect(await screen.findByText('Chegou o Cobbleverse da Salinha!')).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Fechar')))
    expect(mockMark).toHaveBeenCalledWith('cobbleverse-da-salinha')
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

describe('AnnouncementHost e a idade da conta', () => {
  const RANK = 'Chegou o rank global de servidores'
  const JOGOS = 'A Salinha agora tem servidores de jogos'

  it('espera a conta chegar; se é nova, vai direto aos servidores de jogos e depois ao Salinhas em Jogo e à IA', async () => {
    useAuthStore.setState({ user: null })
    useRetrospectivaStore.setState({ available: true, preview: false, year: 2026 })
    await render(<AnnouncementHost />)
    await act(async () => {})
    expect(screen.toJSON()).toBeNull()

    await act(async () => useAuthStore.getState().setUser(account('2026-12-27T12:00:00Z')))
    expect(screen.getByText(JOGOS)).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Fechar')))
    expect(screen.getByText('Salinhas em Jogo: jogue contra outros servidores')).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Agora não')))
    expect(screen.getByText('Sua IA agora cria e configura seus servidores')).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Ver como conectar')))
    expect(mockPush).toHaveBeenCalledWith('/configuracoes/ia')
    expect(screen.toJSON()).toBeNull()
    expect(mockMark.mock.calls).toEqual([['servidores-de-jogos'], ['salinhas-em-jogo-v2'], ['ia-cria-servidores']])
  })

  it('conta sem data de criação: começa pelo rank, como antes', async () => {
    useAuthStore.setState({ user: account() })
    await render(<AnnouncementHost />)
    expect(await screen.findByText(RANK)).toBeOnTheScreen()
  })
})

describe('AnnouncementHost com aviso do time', () => {
  const aviso: Aviso = {
    id: 'a1',
    title: 'Manutenção hoje',
    text: 'Voltamos às 22h.',
    image_url: '',
    button_label: 'Saber mais',
    button_target: 'app:novidades',
    created_at: '2026-12-10T00:00:00Z',
    expires_at: '2999-01-01T00:00:00Z'
  }

  it('passa na frente do anúncio do app; o botão grava e abre a tela', async () => {
    mockFetchAvisos.mockResolvedValue({ announcements: [aviso], can_manage: false })
    await render(<AnnouncementHost />)
    expect(await screen.findByText('Manutenção hoje')).toBeOnTheScreen()
    expect(screen.queryByText('Chegou o rank global de servidores')).toBeNull()
    await act(async () => fireEvent.press(screen.getByText('Saber mais')))
    expect(mockMark).toHaveBeenCalledWith('aviso:a1')
    expect(mockPush).toHaveBeenCalledWith('/novidades')
    expect(screen.queryByText('Manutenção hoje')).toBeNull()
  })

  it('não depende da conta: aparece antes de ela chegar e para conta nova', async () => {
    useAuthStore.setState({ user: null })
    mockFetchAvisos.mockResolvedValue({ announcements: [aviso], can_manage: false })
    await render(<AnnouncementHost />)
    expect(await screen.findByText('Manutenção hoje')).toBeOnTheScreen()
    await act(async () => useAuthStore.getState().setUser(account('2026-12-27T12:00:00Z')))
    expect(screen.getByText('Manutenção hoje')).toBeOnTheScreen()
  })

  it('chega com o app aberto e some se for encerrado, sem gravar como visto', async () => {
    mockRead.mockResolvedValue(['rank-global-servidores'])
    await render(<AnnouncementHost />)
    await act(async () => {
      useAvisosStore.setState({ list: [aviso] })
    })
    expect(screen.getByText('Voltamos às 22h.')).toBeOnTheScreen()
    await act(async () => {
      useAvisosStore.setState({ list: [] })
    })
    expect(screen.queryByText('Voltamos às 22h.')).toBeNull()
    expect(mockMark).not.toHaveBeenCalled()
  })

  it('aviso para um servidor diz para quem é; o de todos, não', async () => {
    mockFetchAvisos.mockResolvedValue({ announcements: [{ ...aviso, target_type: 'servidor', target_label: 'Clube' }, { ...aviso, id: 'a2' }], can_manage: false })
    await render(<AnnouncementHost />)
    expect(await screen.findByText('Aviso para Clube')).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Entendi')))
    expect(screen.getByText('Manutenção hoje')).toBeOnTheScreen()
    expect(screen.queryByText('Aviso para Clube')).toBeNull()
  })

  it('link abre no navegador; tela que o celular não tem fica só com o Entendi', async () => {
    const openURL = jest.mocked(openBrowserAsync)
    mockFetchAvisos.mockResolvedValue({
      announcements: [
        { ...aviso, button_target: 'https://exemplo.com' },
        { ...aviso, id: 'a2', title: 'Vote', button_target: 'app:outra-tela' }
      ],
      can_manage: false
    })
    await render(<AnnouncementHost />)
    await act(async () => fireEvent.press(await screen.findByText('Saber mais')))
    expect(openURL).toHaveBeenCalledWith('https://exemplo.com', expect.anything())
    expect(screen.getByText('Vote')).toBeOnTheScreen()
    expect(screen.queryByText('Saber mais')).toBeNull()
  })

  it('com o teclado aberto, espera', async () => {
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true)
    mockFetchAvisos.mockResolvedValue({ announcements: [aviso], can_manage: false })
    await render(<AnnouncementHost />)
    await act(async () => {})
    expect(screen.queryByText('Manutenção hoje')).toBeNull()
    jest.mocked(Keyboard.isVisible).mockRestore()
  })
})
