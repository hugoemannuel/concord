import { fireEvent, render, screen } from '@testing-library/react-native'
import * as api from '../api/admin'
import { AdminPanel } from './AdminPanel'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../auth/lib/secureTokens')
jest.mock('../api/admin')

const ana = { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' }
const overview: api.Overview = {
  accounts: { total: 1234, new_24h: 2, new_7d: 9, unverified: 3, suspended: 1 },
  online_now: 40,
  in_call: { calls: 2, people: 7 },
  servers: { total: 88, new_24h: 0, new_7d: 4 },
  messages_24h: 5000,
  backend_version: 'abc',
  generated_at: '2026-12-14T12:00:00Z'
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(api.fetchOverview).mockResolvedValue(overview)
  jest.mocked(api.fetchAuditFilters).mockResolvedValue({ actors: [ana], actions: ['usuario.suspender'] })
  jest.mocked(api.fetchAudit).mockResolvedValue({
    entries: [{ id: 1, actor: ana, action: 'usuario.suspender', target_type: 'usuario', target_id: 'u2', target_label: '@bia', detail: { motivo: 'spam' }, created_at: '2026-12-14T12:00:00Z' }],
    has_more: false
  })
})

describe('AdminPanel', () => {
  it('aba que não existe abre a Visão geral, com os números', async () => {
    await render(<AdminPanel initialTab="nao-existe" />)
    expect(await screen.findByLabelText('Contas, 1.234, +2 em 24 h · +9 em 7 dias')).toBeOnTheScreen()
    expect(screen.getByRole('tab', { name: 'Visão geral' })).toBeSelected()
  })

  it('Auditoria: quem fez, o quê e em quem; tocar abre a conta e o filtro refaz a busca', async () => {
    await render(<AdminPanel initialTab="auditoria" />)
    expect(await screen.findByText('Motivo: spam')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ana suspendeu. Conta: @bia' }))
    expect(mockPush).toHaveBeenCalledWith('/admin/conta/u2')

    await fireEvent.press(screen.getByRole('button', { name: 'Ação: Todas' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Suspendeu' }))
    expect(api.fetchAudit).toHaveBeenLastCalledWith({ actor: '', action: 'usuario.suspender', before: undefined })
  })
})
