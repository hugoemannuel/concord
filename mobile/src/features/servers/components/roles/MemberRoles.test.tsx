import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { addMemberRole, removeMemberRole } from '../../api/roles'
import { MemberRoles } from './MemberRoles'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/roles', () => ({
  addMemberRole: jest.fn().mockResolvedValue({ user_id: 'ana', role_ids: ['vip', 'mods'] }),
  removeMemberRole: jest.fn().mockResolvedValue({ user_id: 'ana', role_ids: [] })
}))

const mods = { id: 'mods', name: 'Mods', position: 2, permissions: 0, is_default: false }
const vip = { id: 'vip', name: 'VIP', position: 1, permissions: 0, is_default: false }
const props = { serverId: 's1', userId: 'ana', name: 'Ana', roles: [mods, vip], memberRoleIds: ['vip'], assignable: [mods, vip] }

describe('MemberRoles', () => {
  it('tira com o × e dá pelo "+"', async () => {
    await render(<MemberRoles {...props} editable />)
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar o cargo VIP de Ana' }))
    await waitFor(() => expect(removeMemberRole).toHaveBeenCalledWith('s1', 'ana', 'vip'))
    await fireEvent.press(screen.getByRole('button', { name: 'Dar um cargo a Ana' }))
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mods' }))
    await waitFor(() => expect(addMemberRole).toHaveBeenCalledWith('s1', 'ana', 'mods'))
  })

  it('sem poder editar: só as pílulas', async () => {
    await render(<MemberRoles {...props} editable={false} />)
    expect(screen.getByText('VIP')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Dar um cargo a Ana' })).toBeNull()
  })
})
