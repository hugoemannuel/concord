import { fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../../auth/store/authStore'
import { getInvitePreview } from '../../api/invites'
import { useInvitePreviewCache } from '../../store/invitePreviewCacheStore'
import { useSelectedServerStore } from '../../store/selectedServerStore'
import { useServersStore } from '../../store/serversStore'
import { MessageInviteEmbeds } from './MessageInviteEmbeds'

const mockRouter = { push: jest.fn(), dismissTo: jest.fn() }
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('../../api/invites', () => ({ getInvitePreview: jest.fn() }))

const preview = { server_id: 's1', name: 'Sala', member_count: 12, online_count: 3 }
const text = 'bora https://app-salinha.bhrx.com.br/convite/abcd1234'

beforeEach(() => {
  jest.clearAllMocks()
  useInvitePreviewCache.getState().reset()
  useServersStore.setState({ servers: [] })
  useAuthStore.setState({ user: { id: 'eu' } as never })
})

describe('MessageInviteEmbeds', () => {
  it('convite de outra pessoa: o cartão com as contagens; Entrar abre a confirmação', async () => {
    jest.mocked(getInvitePreview).mockResolvedValue(preview)
    await render(<MessageInviteEmbeds content={text} authorId="ana" />)
    expect(await screen.findByText('Sala')).toBeOnTheScreen()
    expect(screen.getByText('Você foi convidado(a) para entrar num servidor')).toBeOnTheScreen()
    expect(screen.getByText('3 online')).toBeOnTheScreen()
    expect(screen.getByText('12 membros')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/convite/[code]', params: { code: 'ABCD1234' } })
  })

  it('já sou membro: Ir para o servidor seleciona e volta para a lista', async () => {
    jest.mocked(getInvitePreview).mockResolvedValue({ ...preview, is_member: true })
    await render(<MessageInviteEmbeds content={text} authorId="eu" />)
    expect(await screen.findByText('Você enviou um convite para um servidor')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ir para o servidor' }))
    expect(useSelectedServerStore.getState().serverId).toBe('s1')
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/')
  })

  it('convite que não existe: "Convite inválido"; texto sem convite não mostra nada', async () => {
    jest.mocked(getInvitePreview).mockRejectedValue(Object.assign(new Error('x'), { status: 404 }))
    await render(<MessageInviteEmbeds content={text} authorId="ana" />)
    expect(await screen.findByText('Convite inválido')).toBeOnTheScreen()
    expect(screen.getByText('Este convite é inválido ou expirou.')).toBeOnTheScreen()
    await render(<MessageInviteEmbeds content="sem link" authorId="ana" />)
  })
})
