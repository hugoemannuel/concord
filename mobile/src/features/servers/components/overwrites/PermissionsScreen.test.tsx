import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { mockHardwareBack } from '../../../../../tests/mocks/hardwareBack'
import { useAuthStore } from '../../../auth/store/authStore'
import { useToastStore } from '../../../../shared/store/toastStore'
import { setCategoryOverwrite, syncChannelWithCategory } from '../../api/categories'
import { deleteChannelOverwrite, getChannelLayout, listChannels, setChannelOverwrite } from '../../api/channels'
import { Perm } from '../../lib/permissions'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { PermissionsScreen } from './PermissionsScreen'

jest.mock('expo-router', () => ({ useIsFocused: () => true, useRouter: () => ({ push: jest.fn() }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/categories', () => ({
  setCategoryOverwrite: jest.fn().mockResolvedValue(undefined),
  deleteCategoryOverwrite: jest.fn().mockResolvedValue(undefined),
  syncChannelWithCategory: jest.fn().mockResolvedValue(undefined)
}))
jest.mock('../../api/channels', () => ({
  setChannelOverwrite: jest.fn().mockResolvedValue({}),
  deleteChannelOverwrite: jest.fn().mockResolvedValue(undefined),
  listChannels: jest.fn(() => new Promise(() => {})),
  getChannelLayout: jest.fn(() => new Promise(() => {}))
}))

const everyone = { id: 'e', name: '@everyone', position: 0, permissions: Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES, is_default: true }
const mods = { id: 'mods', name: 'Mods', position: 1, permissions: 0, is_default: false }
const geral = {
  id: 'c1', server_id: 's1', name: 'geral', type: 'text' as const, created_by: 'x', created_at: '', updated_at: '',
  overwrites: [{ target_type: 'role' as const, target_id: 'mods', allow: Perm.SEND_MESSAGES, deny: 0 }]
}
const layout = { categories: [{ id: 'k1', name: 'Jogos', position: 0 }], channels: [{ channel_id: 'c1', category_id: 'k1', position: 0, synced: false }] }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(listChannels).mockResolvedValue([geral])
  jest.mocked(getChannelLayout).mockResolvedValue(layout)
  useToastStore.setState({ current: null })
  useAuthStore.setState({ user: { id: 'dono' } as never })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: [geral] }, layoutByServer: { s1: layout } })
  useServerRolesStore.setState({ byServer: { s1: [everyone, mods] } })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'dono' }, { user_id: 'ana', display_name: 'Ana' }] } })
})

describe('PermissionsScreen', () => {
  it('canal: lista os cargos, abre um e nega uma permissão', async () => {
    await render(<PermissionsScreen serverId="s1" target="canal" id="c1" onBack={jest.fn()} />)
    expect(screen.getByText('Permissões de #geral')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Mods, tem regras neste canal' }))
    expect(screen.getByRole('radio', { name: 'Enviar mensagens: Permitir' })).toBeChecked()
    await fireEvent.press(screen.getByRole('radio', { name: 'Ver canais: Negar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(setChannelOverwrite).toHaveBeenCalledWith('s1', 'c1', 'role', 'mods', Perm.SEND_MESSAGES, Perm.VIEW_CHANNEL))
    expect(useToastStore.getState().current?.text).toBe('Permissões salvas!')
  })

  it('remover regras volta para a lista', async () => {
    await render(<PermissionsScreen serverId="s1" target="canal" id="c1" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Mods, tem regras neste canal' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Remover regras' }))
    await waitFor(() => expect(deleteChannelOverwrite).toHaveBeenCalledWith('s1', 'c1', 'role', 'mods'))
    expect(await screen.findByText('Permissões de #geral')).toBeOnTheScreen()
  })

  it('tornar privado nega Ver canais ao @everyone (o dono não precisa de regra própria)', async () => {
    await render(<PermissionsScreen serverId="s1" target="canal" id="c1" onBack={jest.fn()} />)
    await fireEvent(screen.getByLabelText('Canal privado'), 'valueChange', true)
    await waitFor(() => expect(setChannelOverwrite).toHaveBeenCalledWith('s1', 'c1', 'role', 'e', 0, Perm.VIEW_CHANNEL))
    expect(setChannelOverwrite).toHaveBeenCalledTimes(1)
  })

  it('adicionar membro abre direto as permissões dele', async () => {
    await render(<PermissionsScreen serverId="s1" target="canal" id="c1" onBack={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Adicionar membro'), 'an')
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar Ana' }))
    expect(screen.getByText('Ana')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'Enviar mensagens: Permitir' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(setChannelOverwrite).toHaveBeenCalledWith('s1', 'c1', 'member', 'ana', Perm.SEND_MESSAGES, 0))
  })

  it('canal fora da categoria: Sincronizar', async () => {
    await render(<PermissionsScreen serverId="s1" target="canal" id="c1" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Sincronizar' }))
    await waitFor(() => expect(syncChannelWithCategory).toHaveBeenCalledWith('s1', 'c1'))
  })

  it('categoria: grava nas rotas da categoria', async () => {
    await render(<PermissionsScreen serverId="s1" target="categoria" id="k1" onBack={jest.fn()} />)
    expect(screen.getByText('Permissões de Jogos')).toBeOnTheScreen()
    await fireEvent(screen.getByLabelText('Categoria privada'), 'valueChange', true)
    await waitFor(() => expect(setCategoryOverwrite).toHaveBeenCalledWith('s1', 'k1', 'role', 'e', 0, Perm.VIEW_CHANNEL))
  })

  it('Voltar do Android: da pessoa para a lista; com mudança, pergunta antes de perder', async () => {
    const pressBack = mockHardwareBack()
    const onBack = jest.fn()
    await render(<PermissionsScreen serverId="s1" target="canal" id="c1" onBack={onBack} />)
    const openMods = () => fireEvent.press(screen.getByRole('button', { name: 'Mods, tem regras neste canal' }))
    await openMods()
    expect(await pressBack()).toBe(true)
    expect(screen.getByText('Permissões de #geral')).toBeOnTheScreen()
    await openMods()
    await fireEvent.press(screen.getByRole('radio', { name: 'Ver canais: Negar' }))
    expect(await pressBack()).toBe(true)
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('radio', { name: 'Ver canais: Negar' })).toBeChecked()
    await pressBack()
    await fireEvent.press(screen.getByRole('button', { name: 'Sair sem salvar' }))
    await openMods()
    expect(screen.getByRole('radio', { name: 'Ver canais: Negar' })).not.toBeChecked()
    await pressBack()
    expect(await pressBack()).toBe(false)
    expect(onBack).not.toHaveBeenCalled()
  })

  it('sem Gerenciar cargos: sem acesso', async () => {
    useAuthStore.setState({ user: { id: 'ana' } as never })
    await render(<PermissionsScreen serverId="s1" target="canal" id="c1" onBack={jest.fn()} />)
    expect(screen.getByText('Você não tem acesso a esta seção.')).toBeOnTheScreen()
  })
})
