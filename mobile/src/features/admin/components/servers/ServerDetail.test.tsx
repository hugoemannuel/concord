import { fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import * as api from '../../api/admin'
import { ServerDetail } from './ServerDetail'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('../../../auth/lib/secureTokens')
jest.mock('../../api/admin')

const ana = { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' }
const server: api.ServerDetail = {
  id: 's1', name: 'Clube', icon_url: '', owner: ana, members: 140, level: null, created_at: '2026-12-14T12:00:00Z',
  channels: [{ id: 'c1', name: 'geral', type: 'text' }],
  members_list: [{ ...ana, id: 'u2', username: 'bia', display_name: 'Bia', joined_at: '2026-12-15T12:00:00Z' }],
  invites_pending: 2, has_invite_link: true
}

describe('ServerDetail', () => {
  it('mostra dono, números e membros (dizendo que há mais); tocar abre a conta', async () => {
    jest.mocked(api.fetchServer).mockResolvedValue(server)
    await render(<ServerDetail id="s1" />)
    expect(await screen.findByText('Clube')).toBeOnTheScreen()
    expect(screen.getByText('Sem nível')).toBeOnTheScreen()
    expect(screen.getByText('Mostrando os 1 primeiros.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Bia'))
    expect(mockPush).toHaveBeenLastCalledWith('/admin/conta/u2')
    await fireEvent.press(screen.getByText('Ana (@ana)'))
    expect(mockPush).toHaveBeenLastCalledWith('/admin/conta/u1')
  })

  it('servidor que não existe mais', async () => {
    jest.mocked(api.fetchServer).mockRejectedValue(new ApiError(404, 'x'))
    await render(<ServerDetail id="s1" />)
    expect(await screen.findByText('Servidor não encontrado.')).toBeOnTheScreen()
  })
})
