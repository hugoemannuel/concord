import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { mockHardwareBack } from '../../../../../tests/mocks/hardwareBack'
import { useAuthStore } from '../../../auth/store/authStore'
import { useToastStore } from '../../../../shared/store/toastStore'
import { addMemberRole, deleteRole, removeRoleIcon, setRoleEmoji, updateRole, uploadRoleIcon } from '../../api/roles'
import { pickRoleIcon } from '../../lib/pickRoleIcon'
import { Perm } from '../../lib/permissions'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { RoleEditorScreen } from './RoleEditorScreen'

jest.mock('expo-router', () => ({ useIsFocused: () => true, useRouter: () => ({ push: jest.fn() }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../lib/pickRoleIcon', () => ({ pickRoleIcon: jest.fn() }))
jest.mock('../../api/roles', () => ({
  uploadRoleIcon: jest.fn(),
  listServerRoles: jest.fn(() => new Promise(() => {})),
  updateRole: jest.fn(),
  setRoleEmoji: jest.fn(),
  removeRoleIcon: jest.fn(),
  deleteRole: jest.fn().mockResolvedValue(undefined),
  addMemberRole: jest.fn().mockResolvedValue({ user_id: 'bia', role_ids: ['mods'] })
}))

const everyone = { id: 'e', name: '@everyone', position: 0, permissions: Perm.VIEW_CHANNEL, is_default: true }
const adm = { id: 'adm', name: 'Admin', position: 2, permissions: Perm.MANAGE_ROLES | Perm.KICK_MEMBERS, is_default: false }
const mods = { id: 'mods', name: 'Mods', position: 1, permissions: 0, is_default: false }

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useAuthStore.setState({ user: { id: 'ana' } as never })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: [] } })
  useServerRolesStore.setState({ byServer: { s1: [adm, mods, everyone] } })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'ana', role_ids: ['adm'] }, { user_id: 'bia', display_name: 'Bia' }] } })
})

describe('RoleEditorScreen', () => {
  it('muda o nome e a cor e salva só o que mexeu', async () => {
    jest.mocked(updateRole).mockResolvedValue({ ...mods, name: 'Moderação', color: 0xe91e63 })
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    expect(screen.getByText('Editar cargo — Mods')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Nome do cargo'), 'Moderação')
    await fireEvent.press(screen.getByRole('radio', { name: 'Cor #e91e63' }))
    expect(screen.getByText('Cuidado: você tem alterações não salvas.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(updateRole).toHaveBeenCalledWith('s1', 'mods', { name: 'Moderação', color: 0xe91e63 }))
    expect(useToastStore.getState().current?.text).toBe('Cargo salvo!')
  })

  it('com mudança não salva, voltar pergunta antes', async () => {
    const pressBack = mockHardwareBack()
    const onBack = jest.fn()
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={onBack} />)
    expect(await pressBack()).toBe(false)
    await fireEvent.changeText(screen.getByLabelText('Nome do cargo'), 'Moderação')
    expect(await pressBack()).toBe(true)
    await fireEvent.press(screen.getByRole('button', { name: 'Sair sem salvar' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('degradê: escolhe as duas cores e manda o estilo junto', async () => {
    jest.mocked(updateRole).mockResolvedValue({ ...mods, color: 0x2ecc71, color_style: 'gradient', color_secondary: 0xe91e63 })
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Degradê' }))
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Cor #2ecc71' })[0])
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Cor #f1c40f' })[1])
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(updateRole).toHaveBeenCalledWith('s1', 'mods', { color_style: 'gradient', color: 0x2ecc71, color_secondary: 0xf1c40f }))
  })

  it('ícone: um emoji comum, na hora; e tirar', async () => {
    jest.mocked(setRoleEmoji).mockResolvedValue({ ...mods, icon_emoji: '\u{1F525}' })
    jest.mocked(removeRoleIcon).mockResolvedValue(mods)
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    expect(screen.queryByRole('button', { name: 'Tirar ícone' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher emoji' }))
    await fireEvent.press(screen.getAllByText('\u{1F525}')[0])
    await waitFor(() => expect(setRoleEmoji).toHaveBeenCalledWith('s1', 'mods', '\u{1F525}'))
    expect(await screen.findByLabelText('Cargo: Mods')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar ícone' }))
    await waitFor(() => expect(removeRoleIcon).toHaveBeenCalledWith('s1', 'mods'))
  })

  it('ícone por imagem: envia a escolhida; a que não serve diz o motivo', async () => {
    const file = { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' }
    jest.mocked(pickRoleIcon).mockResolvedValueOnce({ error: 'Use uma imagem PNG, JPEG ou WebP.' }).mockResolvedValueOnce({ file })
    jest.mocked(uploadRoleIcon).mockResolvedValue({ ...mods, icon_url: '/api/role-icons/x' })
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar imagem' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Use uma imagem PNG, JPEG ou WebP.'))
    expect(uploadRoleIcon).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar imagem' }))
    await waitFor(() => expect(uploadRoleIcon).toHaveBeenCalledWith('s1', 'mods', file))
    expect(await screen.findByLabelText('Cargo: Mods')).toBeOnTheScreen()
  })

  it('cor livre: fora das prontas, pelo código, com a prévia no nome', async () => {
    jest.mocked(updateRole).mockResolvedValue({ ...mods, color: 0xff8800 })
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher outra cor' }))
    await fireEvent.changeText(screen.getByLabelText(/código/i), '#ff8800')
    await waitFor(() => expect(screen.getByText('Mods')).toHaveStyle({ color: '#ff8800' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(updateRole).toHaveBeenCalledWith('s1', 'mods', { color: 0xff8800 }))
  })

  it('ícone recusado: o motivo em português', async () => {
    jest.mocked(setRoleEmoji).mockRejectedValue(Object.assign(new Error('x'), { code: 'role_hierarchy' }))
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher emoji' }))
    await fireEvent.press(screen.getAllByText('\u{1F525}')[0])
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Você só pode fazer isso com cargos e pessoas abaixo do seu cargo mais alto.'))
  })

  it('permissões: só liga o que eu tenho', async () => {
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Permissões' }))
    expect(screen.getByLabelText('Banir membros')).toBeDisabled()
    await fireEvent(screen.getByLabelText('Expulsar membros'), 'valueChange', true)
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeOnTheScreen()
  })

  it('membros: adicionar alguém ao cargo', async () => {
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Membros' }))
    expect(screen.getByText('Ninguém tem este cargo ainda.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Adicionar membros'), 'bi')
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar Bia' }))
    await waitFor(() => expect(addMemberRole).toHaveBeenCalledWith('s1', 'bia', 'mods'))
    expect(await screen.findByText('Com este cargo — 1')).toBeOnTheScreen()
  })

  it('apagar confirma e volta', async () => {
    const onBack = jest.fn()
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={onBack} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar cargo' }))
    await waitFor(() => expect(deleteRole).toHaveBeenCalledWith('s1', 'mods'))
    expect(onBack).toHaveBeenCalled()
  })

  it('cargo acima do meu: só ver; @everyone só tem Permissões', async () => {
    const { unmount } = await render(<RoleEditorScreen serverId="s1" roleId="adm" onBack={jest.fn()} />)
    expect(screen.getByText('Este cargo está acima do seu: você pode ver, mas não editar.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Apagar' })).toBeNull()
    await unmount()
    await render(<RoleEditorScreen serverId="s1" roleId="e" onBack={jest.fn()} />)
    expect(screen.getByText('Permissões padrão (@everyone)')).toBeOnTheScreen()
    expect(screen.queryByRole('tab', { name: 'Exibição' })).toBeNull()
  })

  it('cargo que sumiu', async () => {
    await render(<RoleEditorScreen serverId="s1" roleId="x" onBack={jest.fn()} />)
    expect(screen.getByText('Este cargo não existe mais.')).toBeOnTheScreen()
  })

  it('atribuição automática: só administrador altera; bloqueia Administrador quando ligada', async () => {
    const autoRole = { ...mods, auto_assign: true }
    useServerRolesStore.setState({ byServer: { s1: [adm, autoRole, everyone] } })
    const { unmount } = await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    expect(screen.getByLabelText('Atribuir automaticamente a novos membros')).toBeDisabled()
    expect(screen.getByText(/Apenas administradores podem configurar esta opção\./)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('tab', { name: 'Permissões' }))
    expect(screen.getByLabelText('Administrador')).toBeDisabled()
    expect(screen.getByText(/Desative a atribuição automática na aba Exibição para habilitar Administrador\./)).toBeOnTheScreen()
    await unmount()

    useAuthStore.setState({ user: { id: 'dono' } as never })
    jest.mocked(updateRole).mockResolvedValue({ ...autoRole, auto_assign: false })
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    const toggle = screen.getByLabelText('Atribuir automaticamente a novos membros')
    expect(toggle).toBeEnabled()
    await fireEvent(toggle, 'valueChange', false)
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(updateRole).toHaveBeenCalledWith('s1', 'mods', { auto_assign: false }))
  })
})
