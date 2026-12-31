import { StyleSheet } from 'react-native'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { listChannelPins } from '../../pins/api/pins'
import { ChatTop, searchScopeOf } from './ChatTop'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { fetchPresence } from '../../friends/api/presence'
import { useConversationsStore } from '../store/conversationsStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import type { PinnedMessage } from '../../pins/api/pins'
import { testPlugin } from '../../plugins/lib/pluginFixture'
import { usePluginsStore } from '../../plugins/store/pluginsStore'

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useRouter: () => ({ push: jest.fn() }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../pins/api/pins', () => ({ listChannelPins: jest.fn().mockResolvedValue([]) }))
jest.mock('../../servers/api/members', () => ({ listServerMembers: jest.fn().mockResolvedValue([]), getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../friends/api/presence', () => ({ fetchPresence: jest.fn() }))

const base = { title: 'geral', prefix: '#', onBack: jest.fn(), clock: null, canPin: false, jumpTo: jest.fn() }

describe('ChatTop', () => {
  it('canal: busca no servidor e as fixadas do canal', async () => {
    await render(<ChatTop {...base} kind="channel" id="c1" serverId="s1" />)
    expect(listChannelPins).toHaveBeenCalledWith('c1')
    await fireEvent.press(screen.getByRole('button', { name: 'Mais opções do canal' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Mensagens fixadas' }))
    expect(await screen.findByText('Nenhuma mensagem fixada ainda')).toBeOnTheScreen()
  })

  it('a barra da fixada pula; "Ir" na lista fecha e pula; membros abrem', async () => {
    const pin = { id: 'm9', author_id: 'u1', author: { id: 'u1', username: 'ana', display_name: 'Ana' }, content: 'regras', created_at: '', pinned_at: '' } as PinnedMessage
    jest.mocked(listChannelPins).mockResolvedValueOnce([pin])
    const jumpTo = jest.fn()
    await render(<ChatTop {...base} kind="channel" id="c1" serverId="s1" canPin jumpTo={jumpTo} />)
    await fireEvent.press(await screen.findByLabelText('Mensagem fixada de Ana: regras'))
    expect(jumpTo).toHaveBeenCalledWith('m9')
    await fireEvent.press(screen.getByRole('button', { name: 'Mais opções do canal' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Mensagens fixadas' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Ir' }))
    expect(jumpTo).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Mensagens fixadas · 1/50')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Membros' }))
    expect(await screen.findByText('Membros')).toBeOnTheScreen()
  })

  it('"Mais opções" → Notificações abre a folha do canal', async () => {
    await render(<ChatTop {...base} kind="channel" id="c1" serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Mais opções do canal' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Notificações' }))
    expect(useNotifySettingsStore.getState().modal).toEqual({ serverId: 's1', channelId: 'c1', name: 'geral' })
  })

  it('"Mais opções" → Plugins, só no servidor que tem algum instalado', async () => {
    usePluginsStore.setState({ byServer: { s1: [testPlugin()] } })
    await render(<ChatTop {...base} kind="channel" id="c1" serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Mais opções do canal' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Plugins' }))
    expect(screen.queryByRole('button', { name: 'Notificações' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Abrir Placar' })).toBeOnTheScreen()
  })

  it('onde a lupa busca', () => {
    expect(searchScopeOf('conversation', 'd1')).toEqual({ kind: 'conversation', id: 'd1' })
    expect(searchScopeOf('channel', 'c1', 's1')).toEqual({ kind: 'server', id: 's1' })
    expect(searchScopeOf('channel', 'c1')).toBeNull()
  })

  it('DM: busca na conversa, sem fixadas', async () => {
    await render(<ChatTop {...base} kind="conversation" id="d1" title="Ana" prefix="@" />)
    expect(screen.queryByRole('button', { name: 'Mais opções do canal' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Buscar mensagens' }))
    expect(screen.getByLabelText('Buscar em Ana')).toBeOnTheScreen()
  })

  it('DM: o @ e o status da pessoa embaixo do nome; o grupo não tem status', async () => {
    jest.mocked(fetchPresence).mockResolvedValue({ u1: 'dnd' } as never)
    const ana = { id: 'u1', username: 'ana', display_name: 'Ana' }
    const common = { unread_count: 0, created_at: '', updated_at: '', members: [ana] }
    useConversationsStore.setState({ conversations: [{ ...common, id: 'd1', type: 'dm', name: '', other_user: ana }, { ...common, id: 'g1', type: 'group', name: 'Turma' }] })
    const { rerender } = await render(<ChatTop {...base} kind="conversation" id="d1" title="Aninha" prefix="@" />)
    expect(await screen.findByText('@ana · Não perturbe')).toBeOnTheScreen()
    await rerender(<ChatTop {...base} kind="conversation" id="g1" title="Turma" prefix="" />)
    expect(screen.queryByText(/ana ·/)).toBeNull()
  })

  it('fixadas: o autor e quem fixou aparecem com o apelido do servidor', async () => {
    const pin = { id: 'm9', author_id: 'u1', author: { id: 'u1', username: 'ana', display_name: 'Ana' }, content: 'regras', created_at: '', pinned_at: '', pinned_by_id: 'u2', pinned_by: { id: 'u2', username: 'bia', display_name: 'Bia' } } as PinnedMessage
    jest.mocked(listChannelPins).mockResolvedValueOnce([pin, { ...pin, id: 'm8' }])
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'u1', nickname: 'Capitã' }, { user_id: 'u2', nickname: 'Xerife' }] } } as never)
    await render(<ChatTop {...base} kind="channel" id="c1" serverId="s1" />)
    expect(await screen.findByLabelText('Mensagem fixada de Capitã: regras')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: '+1 fixada: ver todas' }))
    expect(screen.getAllByText('Xerife')).toHaveLength(2)
  })
})

describe('ChatTop: o nome da pessoa com o estilo dela (#1040)', () => {
  const ana = { id: 'u1', username: 'ana', display_name: 'Ana', name_style: { effect: 'solid', colors: ['#00ff00'] } }
  const colorOf = (name: string) => StyleSheet.flatten(screen.getByText(name).props.style).color
  beforeEach(() => {
    jest.mocked(fetchPresence).mockResolvedValue({} as never)
    useFriendNicknameStore.setState({ nicknames: {} })
    useConversationsStore.setState({ conversations: [{ id: 'd1', type: 'dm', name: '', other_user: ana, members: [ana], unread_count: 0, created_at: '', updated_at: '' }] })
  })

  it('na DM o topo mostra o estilo; com o apelido que dei, não', async () => {
    const { rerender } = await render(<ChatTop {...base} kind="conversation" id="d1" title="Ana" prefix="@" />)
    expect(colorOf('Ana')).toBe('#00ff00')
    useFriendNicknameStore.setState({ nicknames: { u1: 'Aninha' } })
    await rerender(<ChatTop {...base} kind="conversation" id="d1" title="Aninha" prefix="@" />)
    expect(colorOf('Aninha')).not.toBe('#00ff00')
  })
})
