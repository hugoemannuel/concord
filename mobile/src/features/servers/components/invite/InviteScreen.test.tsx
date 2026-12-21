import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../../auth/store/authStore'
import { getInviteBanner, getInvitePreview } from '../../api/invites'
import { joinServerByCode, listServers } from '../../api/servers'
import { useInvitePreviewCache } from '../../store/invitePreviewCacheStore'
import { useServersStore } from '../../store/serversStore'
import { InviteScreen } from './InviteScreen'

jest.mock('../../api/invites', () => ({ getInvitePreview: jest.fn(), getInviteBanner: jest.fn() }))
jest.mock('../../api/servers', () => ({ joinServerByCode: jest.fn(), listServers: jest.fn().mockResolvedValue([]) }))

const preview = { server_id: 's1', name: 'Sala', member_count: 1, online_count: 1 }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(getInviteBanner).mockResolvedValue(null)
  useInvitePreviewCache.getState().reset()
  useServersStore.setState({ servers: [] })
  useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Hugo' } as never })
})

describe('InviteScreen', () => {
  it('Aceitar como <nome> entra e abre o servidor', async () => {
    jest.mocked(getInvitePreview).mockResolvedValue(preview)
    jest.mocked(joinServerByCode).mockResolvedValue({ id: 's1', name: 'Sala', owner_id: 'x' })
    jest.mocked(listServers).mockResolvedValue([{ id: 's1', name: 'Sala', owner_id: 'x' }])
    const onOpen = jest.fn()
    await render(<InviteScreen code="ABCD1234" onOpen={onOpen} onClose={jest.fn()} />)
    expect(await screen.findByText('Sala')).toBeOnTheScreen()
    expect(screen.getByText('1 membro')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Aceitar como Hugo' }))
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('s1'))
    expect(joinServerByCode).toHaveBeenCalledWith('ABCD1234')
  })

  it('banido: o erro aparece na tela; Não, obrigado fecha', async () => {
    jest.mocked(getInvitePreview).mockResolvedValue(preview)
    jest.mocked(joinServerByCode).mockRejectedValue(Object.assign(new Error('x'), { status: 403, code: 'banned' }))
    const onClose = jest.fn()
    await render(<InviteScreen code="ABCD1234" onOpen={jest.fn()} onClose={onClose} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Aceitar como Hugo' }))
    expect(await screen.findByText('Você foi banido deste servidor.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Não, obrigado' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('já sou membro: Abrir servidor', async () => {
    jest.mocked(getInvitePreview).mockResolvedValue({ ...preview, is_member: true })
    const onOpen = jest.fn()
    await render(<InviteScreen code="ABCD1234" onOpen={onOpen} onClose={jest.fn()} />)
    expect(await screen.findByText('Você já está neste servidor')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir servidor' }))
    expect(onOpen).toHaveBeenCalledWith('s1')
  })

  it('banner do servidor: o animado aparece no quadro parado; sem banner, nada', async () => {
    jest.mocked(getInvitePreview).mockResolvedValue(preview)
    jest.mocked(getInviteBanner).mockResolvedValue({ image: '/api/server-profile-images/x', animated: true })
    await render(<InviteScreen code="ABCD1234" onOpen={jest.fn()} onClose={jest.fn()} />)
    const banner = await screen.findByTestId('invite-banner', { includeHiddenElements: true })
    expect(banner.props.source.uri).toMatch(/\/api\/server-profile-images\/x\/static$/)
  })

  it('falhou ao buscar o banner: o convite abre do mesmo jeito', async () => {
    jest.mocked(getInvitePreview).mockResolvedValue(preview)
    jest.mocked(getInviteBanner).mockRejectedValue(new Error('x'))
    await render(<InviteScreen code="ABCD1234" onOpen={jest.fn()} onClose={jest.fn()} />)
    expect(await screen.findByText('Sala')).toBeOnTheScreen()
    expect(screen.queryByTestId('invite-banner', { includeHiddenElements: true })).toBeNull()
  })

  it('convite vencido: diz que venceu', async () => {
    jest.mocked(getInvitePreview).mockRejectedValue(Object.assign(new Error('x'), { status: 404, code: 'invite_expired' }))
    await render(<InviteScreen code="ZZZZ9999" onOpen={jest.fn()} onClose={jest.fn()} />)
    expect(await screen.findByText('Este convite expirou. Peça um novo a quem te chamou.')).toBeOnTheScreen()
  })

  it('convite que não existe: Convite indisponível', async () => {
    jest.mocked(getInvitePreview).mockRejectedValue(Object.assign(new Error('x'), { status: 404 }))
    await render(<InviteScreen code="ZZZZ9999" onOpen={jest.fn()} onClose={jest.fn()} />)
    expect(await screen.findByText('Convite indisponível')).toBeOnTheScreen()
  })
})
