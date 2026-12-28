import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaView: 'SafeAreaView' }))
jest.mock('../../auth/lib/secureTokens', () => ({ loadTokens: jest.fn(), saveTokens: jest.fn(), clearTokens: jest.fn(() => Promise.resolve()) }))
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }))
const mockJoin = jest.fn()
const mockLeave = jest.fn()
jest.mock('../../call/lib/callRuntime', () => ({ callController: { joinChannel: (...a: unknown[]) => mockJoin(...a), leave: (...a: unknown[]) => mockLeave(...a) } }))
const mockApi = { getGuestPreview: jest.fn(), joinWithAccount: jest.fn(), joinAsGuest: jest.fn(), getGuestPasses: jest.fn() }
jest.mock('../api/guestInvites', () => ({
  getGuestPreview: (...a: unknown[]) => mockApi.getGuestPreview(...a),
  joinWithAccount: (...a: unknown[]) => mockApi.joinWithAccount(...a),
  joinAsGuest: (...a: unknown[]) => mockApi.joinAsGuest(...a),
  getGuestPasses: (...a: unknown[]) => mockApi.getGuestPasses(...a)
}))

import { ApiError } from '../../../shared/api/client'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallNoticeStore } from '../../call/store/callNoticeStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useParticipantsStore } from '../../call/store/participantsStore'
import { usePendingLinkStore } from '../../links/store/pendingLinkStore'
import { useServersStore } from '../../servers/store/serversStore'
import { useGuestRosterStore } from '../store/guestRosterStore'
import { useGuestSessionStore } from '../store/guestSessionStore'
import { useGuestVisitsStore } from '../store/guestVisitsStore'
import { GuestLinkScreen } from './GuestLinkScreen'
import type { GuestMedia } from './GuestStage'
import { GuestVisitScreen } from './GuestVisitScreen'
import { GuestVisitsRail } from './GuestVisitsRail'

const TOKEN = 't'.repeat(43)
const ME = { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@x.co' }
const pass = { server_id: 's', server_name: 'BH RX', channel_id: 'c', channel_name: 'Sala', expires_at: '2099-01-01T00:00:00Z', can_speak: true, can_stream: false }
const preview = { server_name: 'BH RX', channel_name: 'Sala', inviter_name: 'Caio', expires_at: pass.expires_at, can_speak: true, can_stream: false }
const guest = { token: 'tok-visitante', user: { id: 'g1', username: 'visitante-1', display_name: 'Ana' }, pass }

const media = (): GuestMedia => ({
  onLeave: jest.fn(),
  onOpenSettings: jest.fn(),
  onToggleShare: jest.fn(),
  onWatch: jest.fn(),
  onStopWatching: jest.fn(),
  renderScreen: () => null,
  onToggleCamera: jest.fn(),
  onFlipCamera: jest.fn(),
  renderCamera: () => null
})
const nav = () => ({ onJoined: jest.fn(), onClose: jest.fn(), onSignIn: jest.fn(), onCreateAccount: jest.fn() })

const enterCall = (): void => useCallSessionStore.getState().begin({ callId: 'k', kind: 'channel', phase: 'active', channelId: 'c', serverId: 's', name: 'Sala' })

beforeEach(() => {
  jest.clearAllMocks()
  mockJoin.mockImplementation(async () => enterCall())
  mockLeave.mockImplementation(async () => useCallSessionStore.getState().reset())
  mockApi.getGuestPreview.mockResolvedValue(preview)
  mockApi.joinWithAccount.mockResolvedValue({ pass })
  mockApi.joinAsGuest.mockResolvedValue(guest)
  mockApi.getGuestPasses.mockResolvedValue([])
  useAuthStore.setState({ status: 'signedIn', user: ME, accessToken: 'a', refreshToken: 'r' })
  useCallSessionStore.getState().reset()
  useCallNoticeStore.getState().dismiss()
  useParticipantsStore.getState().reset()
  useGuestVisitsStore.getState().reset()
  useGuestSessionStore.getState().clear()
  useGuestRosterStore.getState().set([])
  usePendingLinkStore.getState().clear()
  useServersStore.setState({ servers: [] })
})

describe('link de visitante com conta', () => {
  it('confirma, vira visita, entra na call e manda abrir a tela dela', async () => {
    const go = nav()
    await render(<GuestLinkScreen token={TOKEN} media={media()} {...go} />)
    expect(await screen.findByText('Entrar na call de #Sala em BH RX como visitante?')).toBeTruthy()
    await fireEvent.press(screen.getByText('Entrar na call'))
    await waitFor(() => expect(go.onJoined).toHaveBeenCalledWith({ kind: 'visit', serverId: 's' }))
    expect(useGuestVisitsStore.getState().visits).toEqual([pass])
    expect(mockJoin).toHaveBeenCalledWith({ id: 'c', name: 'Sala', serverId: 's' })
  })

  it('já é membro: vai para o servidor, sem virar visita', async () => {
    mockApi.joinWithAccount.mockRejectedValue(new ApiError(409, 'x', 'already_member', { server_id: 's', channel_id: 'c' }))
    const go = nav()
    await render(<GuestLinkScreen token={TOKEN} media={media()} {...go} />)
    await fireEvent.press(await screen.findByText('Entrar na call'))
    await waitFor(() => expect(go.onJoined).toHaveBeenCalledWith({ kind: 'server', serverId: 's' }))
    expect(useGuestVisitsStore.getState().visits).toEqual([])
    expect(mockJoin).not.toHaveBeenCalled()
  })

  it('recusa fica na tela; "Agora não" fecha', async () => {
    mockApi.joinWithAccount.mockRejectedValue(new ApiError(403, 'x', 'access_ended'))
    const go = nav()
    await render(<GuestLinkScreen token={TOKEN} media={media()} {...go} />)
    await fireEvent.press(await screen.findByText('Entrar na call'))
    expect(await screen.findByText('Seu acesso de visitante foi encerrado.')).toBeTruthy()
    await fireEvent.press(screen.getByText('Agora não'))
    expect(go.onClose).toHaveBeenCalled()
  })

  it('link que não vale: avisa sem tentar de novo; sem internet: tenta de novo', async () => {
    mockApi.getGuestPreview.mockRejectedValueOnce(new ApiError(404, 'x', 'guest_invite_not_found'))
    const view = await render(<GuestLinkScreen token={TOKEN} media={media()} {...nav()} />)
    expect(await screen.findByText('Link indisponível')).toBeTruthy()
    expect(screen.queryByText('Tentar de novo')).toBeNull()
    await view.unmount()

    mockApi.getGuestPreview.mockRejectedValueOnce(new Error('rede'))
    await render(<GuestLinkScreen token={TOKEN} media={media()} {...nav()} />)
    await fireEvent.press(await screen.findByText('Tentar de novo'))
    expect(await screen.findByText('Entrar na call')).toBeTruthy()
  })

  it('código torto nem pergunta ao servidor', async () => {
    await render(<GuestLinkScreen token="curto" media={media()} {...nav()} />)
    expect(screen.getByText('Link indisponível')).toBeTruthy()
    expect(mockApi.getGuestPreview).not.toHaveBeenCalled()
  })
})

describe('tela da visita', () => {
  const open = (go = { onBack: jest.fn(), onOpenServer: jest.fn(), onHome: jest.fn() }) => ({ go, view: render(<GuestVisitScreen serverId="s" media={media()} {...go} />) })

  it('fora da call dá para entrar; dentro, só os controles do convite', async () => {
    useGuestVisitsStore.getState().set([pass])
    await open().view
    expect(screen.getByText('Você é visitante em BH RX')).toBeTruthy()
    await fireEvent.press(screen.getByText('Entrar na call'))
    expect(await screen.findByLabelText('Silenciar microfone')).toBeTruthy()
    expect(screen.queryByLabelText('Ligar câmera')).toBeNull()
    expect(screen.queryByLabelText('Mesa de sons')).toBeNull()
  })

  it('convite só para ouvir: sem microfone; com câmera e tela: os botões aparecem', async () => {
    useGuestVisitsStore.getState().set([{ ...pass, can_speak: false, can_stream: true }])
    enterCall()
    await open().view
    expect(screen.queryByLabelText('Silenciar microfone')).toBeNull()
    expect(screen.getByLabelText('Ligar câmera')).toBeTruthy()
    expect(screen.getByLabelText('Compartilhar tela')).toBeTruthy()
  })

  it('marca quem é visitante no nome', async () => {
    useGuestVisitsStore.getState().set([pass])
    useGuestRosterStore.getState().set(['v'])
    enterCall()
    useParticipantsStore.getState().upsert({ id: 'v', username: 'v', display_name: 'Vera' })
    useParticipantsStore.getState().upsert({ id: 'm', username: 'm', display_name: 'Mel' })
    await open().view
    expect(screen.getByText('Vera · Visitante')).toBeTruthy()
    expect(screen.getByText('Mel')).toBeTruthy()
  })

  it('virou membro: abre o servidor; a visita acabou: volta ao Início', async () => {
    useGuestVisitsStore.getState().set([pass])
    const { go, view } = open()
    await view
    await act(async () => useGuestVisitsStore.getState().becameMember('s'))
    expect(go.onOpenServer).toHaveBeenCalledWith('s')

    useGuestVisitsStore.getState().reset()
    useGuestVisitsStore.getState().set([])
    const other = open()
    await other.view
    expect(other.go.onHome).toHaveBeenCalled()
  })
})

describe('visitas no trilho', () => {
  it('mostra o servidor que convidou e abre a visita', async () => {
    useGuestVisitsStore.getState().set([pass])
    await render(<GuestVisitsRail />)
    await fireEvent.press(screen.getByLabelText('BH RX (visitante)'))
    expect(mockPush).toHaveBeenCalledWith('/visitas/s')
  })

  it('sem visita, vencida ou de servidor de que sou membro: nada', async () => {
    const view = await render(<GuestVisitsRail />)
    expect(screen.queryByText('Visitas')).toBeNull()
    await act(async () => useGuestVisitsStore.getState().set([{ ...pass, expires_at: '2020-01-01T00:00:00Z' }]))
    expect(screen.queryByText('Visitas')).toBeNull()
    await act(async () => useGuestVisitsStore.getState().set([pass]))
    expect(screen.getByText('Visitas')).toBeTruthy()
    await act(async () => useServersStore.setState({ servers: [{ id: 's', name: 'BH RX' } as never] }))
    expect(screen.queryByText('Visitas')).toBeNull()
    await view.unmount()
  })
})

describe('link de visitante sem conta', () => {
  beforeEach(() => useAuthStore.setState({ status: 'signedOut', user: null, accessToken: null, refreshToken: null }))

  const joinAs = async (name: string, go = nav()): Promise<ReturnType<typeof nav>> => {
    await render(<GuestLinkScreen token={TOKEN} media={media()} {...go} />)
    await fireEvent.changeText(await screen.findByLabelText('Seu nome na call'), name)
    await fireEvent.press(screen.getByText('Entrar na call'))
    return go
  }

  it('entra só com o nome e cai na call do convite', async () => {
    await joinAs('  Ana ')
    expect(await screen.findByLabelText('Silenciar microfone')).toBeTruthy()
    expect(mockApi.joinAsGuest).toHaveBeenCalledWith(TOKEN, 'Ana')
    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', accessToken: 'tok-visitante', refreshToken: null })
    expect(mockJoin).toHaveBeenCalledTimes(1)
  })

  it('nome recusado aparece no campo', async () => {
    mockApi.joinAsGuest.mockRejectedValue(new ApiError(400, 'x', 'invalid_name'))
    await joinAs('A')
    expect(await screen.findByText('O nome precisa ter de 2 a 32 caracteres.')).toBeTruthy()
    expect(useAuthStore.getState().status).toBe('signedOut')
  })

  it('"Já tenho conta" vai para o login e guarda o link para depois', async () => {
    const go = nav()
    await render(<GuestLinkScreen token={TOKEN} media={media()} {...go} />)
    await fireEvent.press(await screen.findByText('Já tenho conta'))
    expect(go.onSignIn).toHaveBeenCalled()
    expect(usePendingLinkStore.getState().path).toBe(`/visitante/${TOKEN}`)
  })

  it('saiu da call: dá para voltar enquanto o acesso vale', async () => {
    await joinAs('Ana')
    await screen.findByLabelText('Silenciar microfone')
    await act(async () => useCallSessionStore.getState().reset())
    await fireEvent.press(await screen.findByText('Voltar para a call'))
    expect(await screen.findByLabelText('Silenciar microfone')).toBeTruthy()
    expect(mockJoin).toHaveBeenCalledTimes(2)
  })

  it('o X pergunta; sair encerra a sessão e oferece criar conta', async () => {
    const go = await joinAs('Ana')
    await fireEvent.press(await screen.findByLabelText('Sair da call de visitante'))
    expect(screen.getByText('Sair da call?')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Sair'))
    expect(await screen.findByText('Seu acesso de visitante foi encerrado neste aparelho.')).toBeTruthy()
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedOut'))
    expect(mockLeave).toHaveBeenCalled()
    await fireEvent.press(screen.getByText('Criar conta na Salinha'))
    expect(go.onCreateAccount).toHaveBeenCalled()
    expect(useGuestSessionStore.getState().link).toBeNull()
  })

  it('o servidor encerrou o acesso: mostra o motivo', async () => {
    await joinAs('Ana')
    await screen.findByLabelText('Silenciar microfone')
    await act(async () => useGuestSessionStore.getState().end('removed'))
    expect(await screen.findByText('Você foi removido da call.')).toBeTruthy()
  })

  it('já visitante por outro link: sai daquela call antes de entrar nesta', async () => {
    useAuthStore.setState({ status: 'guest', accessToken: 'antigo' })
    useGuestSessionStore.getState().start('o'.repeat(43), pass)
    await joinAs('Ana')
    await waitFor(() => expect(useAuthStore.getState().accessToken).toBe('tok-visitante'))
    expect(mockLeave.mock.invocationCallOrder[0]).toBeLessThan(mockApi.joinAsGuest.mock.invocationCallOrder[0] ?? 0)
  })
})
