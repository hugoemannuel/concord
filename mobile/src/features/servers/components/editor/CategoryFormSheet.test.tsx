import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../../shared/store/toastStore'
import { createCategory, updateCategory } from '../../api/categories'
import { Perm } from '../../lib/permissions'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { CategoryFormSheet } from './CategoryFormSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/categories', () => ({ createCategory: jest.fn().mockResolvedValue(undefined), updateCategory: jest.fn().mockResolvedValue(undefined) }))
jest.mock('../../api/channels', () => ({ listChannels: jest.fn().mockResolvedValue([]), getChannelLayout: jest.fn().mockResolvedValue(null) }))

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions: Perm.VIEW_CHANNEL, is_default: true }, { id: 'r1', name: 'Mods', position: 1, permissions: 0, is_default: false }] } })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'ana', username: 'ana', display_name: 'Ana' }] } })
})

describe('CategoryFormSheet', () => {
  it('criar privada com um cargo e um membro', async () => {
    const onClose = jest.fn()
    await render(<CategoryFormSheet serverId="s1" canManageRoles onClose={onClose} />)
    await fireEvent.changeText(screen.getByLabelText('Nome da categoria'), ' Jogos ')
    await fireEvent(screen.getByLabelText('Categoria privada'), 'valueChange', true)
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mods' }))
    await fireEvent.changeText(screen.getByLabelText('Buscar membro'), 'an')
    await fireEvent.press(screen.getByText('Ana'))
    expect(screen.getByRole('button', { name: 'Tirar Ana' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Criar categoria' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(createCategory).toHaveBeenCalledWith('s1', 'Jogos', { private: true, role_ids: ['r1'], member_ids: ['ana'] })
  })

  it('editar sem Gerenciar cargos: só o nome', async () => {
    await render(<CategoryFormSheet serverId="s1" category={{ id: 'k1', name: 'Jogos', position: 0 }} canManageRoles={false} onClose={jest.fn()} />)
    expect(screen.queryByLabelText('Categoria privada')).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Nome da categoria'), 'Games')
    await fireEvent.press(screen.getByRole('button', { name: 'Editar categoria' }))
    await waitFor(() => expect(updateCategory).toHaveBeenCalledWith('s1', 'k1', 'Games', undefined))
  })

  it('falha avisa', async () => {
    jest.mocked(createCategory).mockRejectedValueOnce(new Error('x'))
    await render(<CategoryFormSheet serverId="s1" canManageRoles onClose={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Nome da categoria'), 'X')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar categoria' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Não foi possível alterar as categorias.'))
  })
})
