import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useToastStore } from '../../../shared/store/toastStore'
import { combine, Perm } from '../../servers/lib/permissions'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { applyCastigo, liftCastigo, startCastigoVote } from '../api/castigos'
import { useCastigoStore } from '../store/castigoStore'
import { CastigoActions } from './CastigoActions'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../servers/api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../servers/api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))
jest.mock('../api/castigos', () => ({ applyCastigo: jest.fn(), liftCastigo: jest.fn().mockResolvedValue({ ok: true }), startCastigoVote: jest.fn() }))

const everyone = { id: 'e', position: 0, permissions: Perm.VIEW_CHANNEL, is_default: true }
const mod = { id: 'mod', position: 1, permissions: combine(Perm.MUTE_MEMBERS, Perm.START_CASTIGO), is_default: false }
const future = new Date(Date.now() + 600_000).toISOString()

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useCastigoStore.setState({ byServer: {}, votes: {} })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: [] } })
  useServerRolesStore.setState({ byServer: { s1: [everyone, mod] } })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'eu', role_ids: ['mod'] }, { user_id: 'ana' }, { user_id: 'dono' }] } })
  useAuthStore.setState({ user: { id: 'eu' } as never })
})

describe('CastigoActions', () => {
  it('quem silencia: castiga agora (falar, 5 min)', async () => {
    jest.mocked(applyCastigo).mockResolvedValue({ server_id: 's1', user_id: 'ana', speak_until: future, connect_until: null, listen_until: null })
    await render(<CastigoActions serverId="s1" callId="c1" userId="ana" name="Ana" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Castigo…' }))
    expect(screen.getByText('Castigo para Ana')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Castigar agora' }))
    await waitFor(() => expect(applyCastigo).toHaveBeenCalledWith('s1', { user_id: 'ana', effects: { speak: true, connect: false, listen: false }, duration: 300 }))
    expect(useToastStore.getState().current?.text).toBe('Ana está de castigo.')
    expect(await screen.findByRole('button', { name: 'Tirar castigo' })).toBeOnTheScreen()
  })

  it('escolha que o cargo não cobre trava o direto; abrir votação com 1 hora', async () => {
    jest.mocked(startCastigoVote).mockResolvedValue({ id: 'v', call_id: 'c1' } as never)
    await render(<CastigoActions serverId="s1" callId="c1" userId="ana" name="Ana" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Castigo…' }))
    await fireEvent(screen.getByLabelText('Escutar'), 'valueChange', true)
    expect(screen.getByText('Seu cargo não deixa castigar direto com essa escolha.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Castigar agora' })).toBeDisabled()
    await fireEvent.press(screen.getByRole('radio', { name: '1 hora' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir votação' }))
    await waitFor(() => expect(startCastigoVote).toHaveBeenCalledWith('c1', { user_id: 'ana', effects: { speak: true, connect: false, listen: true }, duration: 3600 }))
  })

  it('tirar castigo', async () => {
    useCastigoStore.setState({ byServer: { s1: { ana: { server_id: 's1', user_id: 'ana', speak_until: future, connect_until: null, listen_until: null } } }, votes: {} })
    await render(<CastigoActions serverId="s1" callId="c1" userId="ana" name="Ana" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar castigo' }))
    await waitFor(() => expect(liftCastigo).toHaveBeenCalledWith('s1', 'ana'))
    expect(useToastStore.getState().current?.text).toBe('O castigo de Ana acabou.')
  })

  it('no dono, nada', async () => {
    await render(<CastigoActions serverId="s1" callId="c1" userId="dono" name="Dono" />)
    expect(screen.queryByRole('button', { name: 'Castigo…' })).toBeNull()
  })
})
