import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../../auth/store/authStore'
import { useToastStore } from '../../../../shared/store/toastStore'
import * as ImagePicker from 'expo-image-picker'
import { reportConduct } from '../../../conduta/api/conduta'
import { banMember, kickMember, setMemberNickname } from '../../api/servers'
import { Perm } from '../../lib/permissions'
import { serverAccess } from '../../lib/serverAccess'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServersStore } from '../../store/serversStore'
import { memberMatches, MembersSection } from './MembersSection'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../../../conduta/api/conduta', () => ({ reportConduct: jest.fn().mockResolvedValue({ id: 'r1' }) }))
jest.mock('../../api/servers', () => ({
  kickMember: jest.fn().mockResolvedValue(undefined),
  banMember: jest.fn().mockResolvedValue(undefined),
  setMemberNickname: jest.fn().mockResolvedValue({ server_id: 's1', user_id: 'ana', nickname: 'Aninha' })
}))

const members = [
  { user_id: 'dono', username: 'dono', display_name: 'Dono' },
  { user_id: 'mod', username: 'mod', display_name: 'Mod', role_ids: ['r-mod'] },
  { user_id: 'ana', username: 'ana', display_name: 'Ana' }
]
const roles = [
  { id: 'e', position: 0, permissions: Perm.VIEW_CHANNEL, is_default: true },
  { id: 'r-mod', position: 1, permissions: Perm.KICK_MEMBERS | Perm.BAN_MEMBERS | Perm.MANAGE_NICKNAMES, is_default: false }
]
const accessFor = (meId: string) => serverAccess({ ownerId: 'dono', meId, members, roles, channels: [] })

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useAuthStore.setState({ user: { id: 'mod' } as never })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }] })
  useServerMembersStore.setState({ byServer: { s1: members } })
})

describe('MembersSection', () => {
  // Regressão: a seção desenhava todos os membros, com os botões de cada um, de uma vez.
  it('servidor grande: só desenha o que aparece', async () => {
    useServerMembersStore.setState({ byServer: { s1: Array.from({ length: 300 }, (_, i) => ({ user_id: `m${i}`, username: `m${i}`, display_name: `Pessoa ${i}` })) } })
    await render(<MembersSection serverId="s1" access={accessFor('mod')} />)
    expect(screen.getByText('Membros — 300')).toBeOnTheScreen()
    expect(screen.getAllByText(/^Pessoa/).length).toBeLessThan(60)
  })

  it('moderador: age em quem está abaixo; no dono, nada', async () => {
    await render(<MembersSection serverId="s1" access={accessFor('mod')} />)
    expect(screen.getByText('Membros — 3')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Expulsar Ana' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Expulsar Dono' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Banir Mod' })).toBeNull()
  })

  it('expulsar pede o motivo, e só então tira da lista', async () => {
    await render(<MembersSection serverId="s1" access={accessFor('mod')} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Expulsar Ana' }))
    expect(screen.getByRole('button', { name: 'Expulsar' })).toBeDisabled()
    await fireEvent.press(screen.getByRole('radio', { name: 'Outro motivo' }))
    expect(screen.queryByLabelText('Motivo (opcional)')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Expulsar' }))
    await waitFor(() => expect(kickMember).toHaveBeenCalledWith('s1', 'ana'))
    await waitFor(() => expect(useServerMembersStore.getState().byServer.s1.map((m) => m.user_id)).toEqual(['dono', 'mod']))
    expect(useToastStore.getState().current?.text).toBe('Ana foi expulso(a) do servidor.')
  })

  it('banir manda o motivo', async () => {
    await render(<MembersSection serverId="s1" access={accessFor('mod')} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Banir Ana' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Outro motivo' }))
    await fireEvent.changeText(screen.getByLabelText('Motivo (opcional)'), ' spam ')
    await fireEvent.press(screen.getByRole('button', { name: 'Banir' }))
    await waitFor(() => expect(banMember).toHaveBeenCalledWith('s1', 'ana', 'spam'))
  })

  it('banir por má conduta exige o motivo e uma prova, e vira registro', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///p.png', fileName: 'p.png', mimeType: 'image/png', fileSize: 10 }] } as never)
    await render(<MembersSection serverId="s1" access={accessFor('mod')} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Banir Ana' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Má conduta' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Banir' }))
    expect(screen.getByText('Escreva o motivo.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('O que aconteceu'), ' ofendeu ')
    await fireEvent.press(screen.getByRole('button', { name: 'Banir' }))
    expect(screen.getByText('Anexe pelo menos uma imagem de prova.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar prova' }))
    expect(await screen.findByText('1/4 imagens · até 5 MB cada')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Banir' }))
    await waitFor(() => expect(reportConduct).toHaveBeenCalledWith('s1', 'ban', 'ana', 'ofendeu', [expect.objectContaining({ uri: 'file:///p.png' })]))
    expect(banMember).not.toHaveBeenCalled()
    await waitFor(() => expect(useServerMembersStore.getState().byServer.s1.some((m) => m.user_id === 'ana')).toBe(false))
  })

  it('apelido salva e atualiza o nome na lista', async () => {
    await render(<MembersSection serverId="s1" access={accessFor('mod')} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Apelido de Ana' }))
    expect(screen.getByText('Alterar apelido de Ana')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Apelido'), 'Aninha')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(setMemberNickname).toHaveBeenCalledWith('s1', 'ana', 'Aninha'))
    expect(await screen.findByText('Aninha')).toBeOnTheScreen()
    expect(useToastStore.getState().current?.text).toBe('O apelido de Ana agora é Aninha.')
  })

  it('busca pelo apelido, nome ou @; sem resultado, o aviso', async () => {
    expect(memberMatches({ user_id: 'x', nickname: 'Zé' }, 'zé')).toBe(true)
    expect(memberMatches({ user_id: 'x', username: 'ana' }, 'bia')).toBe(false)
    await render(<MembersSection serverId="s1" access={accessFor('ana')} />)
    expect(screen.queryByRole('button', { name: /Expulsar/ })).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Buscar membros'), 'ninguém')
    expect(screen.getByText('Ninguém encontrado.')).toBeOnTheScreen()
  })
})
