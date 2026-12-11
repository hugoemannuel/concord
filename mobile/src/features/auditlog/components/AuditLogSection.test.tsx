import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { fetchAuditLog, type AuditEntry } from '../api/auditLog'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { AuditLogSection } from './AuditLogSection'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/auditLog', () => ({ fetchAuditLog: jest.fn() }))

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 1,
  action: 'member.kick',
  created_at: '2026-10-30T12:00:00Z',
  actor_id: 'a1',
  actor_name: 'Fulano',
  actor_avatar_url: null,
  target_type: 'member',
  target_id: 'b2',
  target_name: 'Ciclano',
  channel_id: '',
  channel_name: '',
  changes: [],
  reason: '',
  ...over
})

beforeEach(() => {
  jest.clearAllMocks()
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'a1', display_name: 'Fulano' }] } })
})

describe('AuditLogSection', () => {
  it('mostra as frases; com mudanças, toca e abre os detalhes', async () => {
    const renamed = entry({ id: 2, action: 'channel.update', target_type: 'channel', target_name: 'geral', changes: [{ field: 'name', before: 'geral', after: 'papo' }] })
    jest.mocked(fetchAuditLog).mockResolvedValue({ entries: [entry({}), renamed], next_before: null })
    await render(<AuditLogSection serverId="s1" />)
    expect(await screen.findByText(/expulsou/)).toBeOnTheScreen()
    const button = screen.getByRole('button', { name: /Ver detalhes$/ })
    await fireEvent.press(button)
    expect(screen.getByText('papo', { exact: false })).toBeOnTheScreen()
    expect(screen.queryByText('Carregar mais')).toBeNull()
  })

  it('filtrar por ação busca de novo; vazio com filtro avisa', async () => {
    jest.mocked(fetchAuditLog).mockResolvedValueOnce({ entries: [entry({})], next_before: 1 }).mockResolvedValue({ entries: [], next_before: null })
    await render(<AuditLogSection serverId="s1" />)
    expect(await screen.findByText('Carregar mais')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Filtrar por ação: Todas as ações' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Membro banido' }))
    await waitFor(() => expect(fetchAuditLog).toHaveBeenLastCalledWith('s1', { actorId: undefined, action: 'member.ban' }, null))
    expect(await screen.findByText('Nenhuma ação encontrada com esses filtros.')).toBeOnTheScreen()
  })

  it('falha: tentar de novo', async () => {
    jest.mocked(fetchAuditLog).mockRejectedValueOnce(new Error('x')).mockResolvedValue({ entries: [], next_before: null })
    await render(<AuditLogSection serverId="s1" />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Nada foi registrado ainda.')).toBeOnTheScreen()
  })
})
