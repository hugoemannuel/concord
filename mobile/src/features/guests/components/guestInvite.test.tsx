import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Share } from 'react-native'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../auth/lib/secureTokens', () => ({ loadTokens: jest.fn(), saveTokens: jest.fn(), clearTokens: jest.fn() }))
const mockCopy = jest.fn((_text: string) => Promise.resolve(true))
jest.mock('expo-clipboard', () => ({ setStringAsync: (text: string) => mockCopy(text) }))
const mockApi = { createGuestInvite: jest.fn(), listGuestInvites: jest.fn(), removeGuest: jest.fn(), revokeGuestInvite: jest.fn() }
jest.mock('../api/guestInvites', () => ({
  createGuestInvite: (...a: unknown[]) => mockApi.createGuestInvite(...a),
  listGuestInvites: (...a: unknown[]) => mockApi.listGuestInvites(...a),
  removeGuest: (...a: unknown[]) => mockApi.removeGuest(...a),
  revokeGuestInvite: (...a: unknown[]) => mockApi.revokeGuestInvite(...a)
}))
let mockPerms = 0
jest.mock('../../servers/hooks/useServerSettingsAccess', () => ({ useServerSettingsAccess: () => ({ channelPerms: () => mockPerms }) }))

import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { Perm } from '../../servers/lib/permissions'
import { useServersStore } from '../../servers/store/serversStore'
import { GuestInviteEntry } from './GuestInviteEntry'
import { GuestInviteSheet } from './GuestInviteSheet'

const TOKEN = 't'.repeat(43)
const invite = {
  id: 'i1',
  server_id: 's',
  channel_id: 'c',
  created_by: 'eu',
  expires_at: '2099-01-01T00:00:00Z',
  can_speak: true,
  can_stream: false,
  guests: [
    { user_id: 'g1', display_name: 'Ana' },
    { user_id: 'g2', display_name: 'Bia', ended_at: '2026-01-01T00:00:00Z' }
  ]
}

beforeEach(() => {
  jest.clearAllMocks()
  mockPerms = Perm.INVITE_GUESTS
  mockApi.listGuestInvites.mockResolvedValue([])
  mockApi.createGuestInvite.mockResolvedValue({ id: 'i1', token: TOKEN, expires_at: '2099-01-01T00:00:00Z' })
  mockApi.removeGuest.mockResolvedValue(undefined)
  mockApi.revokeGuestInvite.mockResolvedValue(undefined)
  useToastStore.setState({ current: null })
  useServersStore.setState({ channelsByServer: {} })
  useCallSessionStore.getState().begin({ callId: 'k', kind: 'channel', phase: 'active', channelId: 'c', serverId: 's' })
})

describe('botão "Convidar visitante"', () => {
  it('abre a folha para quem tem a permissão no canal', async () => {
    await render(<GuestInviteEntry />)
    await fireEvent.press(screen.getByLabelText('Convidar visitante'))
    expect(await screen.findByText('Convidar visitante para a call')).toBeTruthy()
  })

  it('sem a permissão, fora da call ou em canal 18+, não aparece', async () => {
    mockPerms = 0
    const view = await render(<GuestInviteEntry />)
    expect(screen.queryByLabelText('Convidar visitante')).toBeNull()
    mockPerms = Perm.INVITE_GUESTS
    useServersStore.setState({ channelsByServer: { s: [{ id: 'c', age_restricted: true } as never] } })
    await view.rerender(<GuestInviteEntry />)
    expect(screen.queryByLabelText('Convidar visitante')).toBeNull()
    useServersStore.setState({ channelsByServer: {} })
    useCallSessionStore.getState().reset()
    await view.rerender(<GuestInviteEntry />)
    expect(screen.queryByLabelText('Convidar visitante')).toBeNull()
  })
})

describe('folha do convite de visitante', () => {
  const open = (): Promise<unknown> => render(<GuestInviteSheet channelId="c" onClose={jest.fn()} />) as never

  it('gera o link com as escolhas, copia e compartilha', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never)
    await open()
    expect(await screen.findByText('Nenhum link ativo nesta call.')).toBeTruthy()
    await fireEvent.press(screen.getByRole('radio', { name: '6 horas' }))
    await fireEvent(screen.getByLabelText('Câmera e tela'), 'valueChange', true)
    await fireEvent.press(screen.getByText('Gerar link'))
    const link = `https://app-salinha.bhrx.com.br/visitante/${TOKEN}`
    expect(await screen.findByText(link)).toBeTruthy()
    expect(mockApi.createGuestInvite).toHaveBeenCalledWith({ channel_id: 'c', duration: '6h', can_speak: true, can_stream: true })
    await fireEvent.press(screen.getByText('Copiar link'))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Link copiado!'))
    expect(mockCopy).toHaveBeenCalledWith(link)
    await fireEvent.press(screen.getByText('Compartilhar'))
    expect(share).toHaveBeenCalledWith({ message: link })
    await fireEvent.press(screen.getByText('Gerar outro link'))
    expect(screen.getByText('Gerar link')).toBeTruthy()
  })

  it('mostra quem entrou, expulsa e revoga', async () => {
    mockApi.listGuestInvites.mockResolvedValue([invite])
    await open()
    expect(await screen.findByText('Ana')).toBeTruthy()
    expect(screen.getByText('Acesso encerrado')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Expulsar Ana'))
    expect(mockApi.removeGuest).toHaveBeenCalledWith('s', 'g1')
    await fireEvent.press(screen.getByText('Revogar link'))
    expect(mockApi.revokeGuestInvite).toHaveBeenCalledWith('i1')
    await waitFor(() => expect(mockApi.listGuestInvites).toHaveBeenCalledTimes(3))
  })

  it('a lista que não carrega oferece tentar de novo', async () => {
    mockApi.listGuestInvites.mockRejectedValueOnce(new Error('rede'))
    await open()
    await fireEvent.press(await screen.findByText('Tentar de novo'))
    expect(await screen.findByText('Nenhum link ativo nesta call.')).toBeTruthy()
  })

  it('recusa do servidor vira aviso com o motivo', async () => {
    mockApi.createGuestInvite.mockRejectedValue(new ApiError(403, 'x', 'not_in_call'))
    await open()
    await fireEvent.press(await screen.findByText('Gerar link'))
    await waitFor(() => expect(useToastStore.getState().current).toMatchObject({ tone: 'error', text: 'Entre na call para convidar um visitante.' }))
  })
})
