import { act, fireEvent, render as renderBare, screen, within } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useApoioStore } from '../../apoio/store/apoioStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useVoiceChannelsStore } from '../../call/store/voiceChannelsStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { GUEST_COPY } from '../../guests/lib/guestCopy'
import { useGuestVisitsStore } from '../../guests/store/guestVisitsStore'
import { colors } from '../../../shared/theme/tokens'
import type { Server } from '../api/servers'
import * as railBadges from './rail/RailBadges'
import { RailDms } from './RailDms'
import { ServerRail } from './ServerRail'

/** O arrasto do trilho precisa da raiz dos gestos (no app ela está no layout). */
const render = (screenUi: ReactElement) => renderBare(screenUi, { wrapper: GestureHandlerRootView })

jest.mock('../api/serverLayout', () => ({ getServerLayout: jest.fn().mockResolvedValue([]), saveServerLayout: jest.fn() }))

const railItemLabel = jest.spyOn(railBadges, 'railItemLabel')

const dm = (id: string, name: string, unread_count: number) =>
  ({ id, type: 'dm', name: '', members: [], unread_count, created_at: '2026-11-01', updated_at: '2026-11-01', other_user: { id: `u-${id}`, username: name, display_name: name } }) as never

beforeEach(() => {
  useConversationsStore.setState({ conversations: [] })
  useFriendsStore.setState({ pending: [] })
  useUnreadStore.getState().reset()
  useVoiceChannelsStore.getState().reset()
  useCallSessionStore.getState().reset()
})

const servers: Server[] = [
  { id: 's1', name: 'BH RX', owner_id: 'u' },
  { id: 's2', name: 'Stations', owner_id: 'u' }
]

describe('ServerRail', () => {
  it('mostra as DMs no topo e um botão por servidor', async () => {
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'Mensagens diretas' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'BH RX' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Stations' })).toBeOnTheScreen()
  })

  it('as visitas de visitante aparecem no trilho, depois dos servidores', async () => {
    const visit = { server_id: 's9', server_name: 'Sala da Bia', server_icon_url: null, expires_at: new Date(Date.now() + 3_600_000).toISOString() }
    useGuestVisitsStore.setState({ visits: [visit as never] })
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} />)
    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string)
    expect(names.indexOf(GUEST_COPY.railLabel('Sala da Bia'))).toBeGreaterThan(names.indexOf('Stations'))
    await act(async () => useGuestVisitsStore.setState({ visits: [] }))
  })

  it('tocar num servidor seleciona ele; tocar nas DMs seleciona null', async () => {
    const onSelect = jest.fn()
    await render(<ServerRail servers={servers} selectedId="s1" onSelect={onSelect} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Stations' }))
    expect(onSelect).toHaveBeenLastCalledWith('s2')
    await fireEvent.press(screen.getByRole('button', { name: 'Mensagens diretas' }))
    expect(onSelect).toHaveBeenLastCalledWith(null)
  })

  it('o selo do ícone de DMs soma as não lidas e os pedidos de amizade recebidos, e o leitor de tela diz', async () => {
    useConversationsStore.setState({ conversations: [dm('c1', 'Ana', 3), dm('c2', 'Bia', 1)] })
    useFriendsStore.setState({ pending: [{ user_id: 'u9', username: 'caio', display_name: 'Caio', direction: 'incoming' }] as never })
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'Mensagens diretas, 4 mensagens não lidas, 1 pedido de amizade' })).toBeOnTheScreen()
    expect(screen.getByText('5')).toBeOnTheScreen()
  })

  // Regressão: o leitor de tela dizia só o nome do servidor; o ponto branco não era anunciado.
  it('servidor com mensagem não lida: selo com a quantidade, dita pelo leitor de tela', async () => {
    useUnreadStore.setState({ byServer: { s2: 3 } })
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'Stations, 3 mensagens não lidas' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'BH RX' })).toBeOnTheScreen()
  })

  it('selo de voz: chamada em andamento, e a minha', async () => {
    const call = (id: string, server_id: string) => ({ call: { id, type: 'channel' as const, channel_id: `v-${id}`, server_id, initiator_id: 'u', status: 'active' as const }, participants: [{ user_id: 'u' }] })
    useVoiceChannelsStore.setState({ channels: { 'v-1': call('1', 's1'), 'v-2': call('2', 's2') } })
    useCallSessionStore.getState().begin({ callId: '2', kind: 'channel', phase: 'active', name: 'sala', channelId: 'v-2', serverId: 's2' })
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'BH RX, chamada em andamento' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Stations, em chamada' })).toBeOnTheScreen()
  })

  // Regressão: uma não lida em qualquer lugar redesenhava a tela inicial inteira.
  it('mensagem num servidor só redesenha o ícone dele', async () => {
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} />)
    const before = railItemLabel.mock.calls.length
    await act(async () => useUnreadStore.setState({ byServer: { s1: 1 } }))
    expect(railItemLabel.mock.calls.slice(before).map(([name]) => name)).toEqual(['BH RX'])
  })

  it('anuncia qual está selecionado', async () => {
    await render(<ServerRail servers={servers} selectedId="s2" onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'Stations' })).toBeSelected()
    expect(screen.getByRole('button', { name: 'BH RX' })).not.toBeSelected()
  })

  // #1031: as funções do app não se misturam com os servidores.
  it('Melhorias e Apoio ficam no rodapé fixo, fora da lista que rola (como na web)', async () => {
    const ends_at = new Date(Date.now() + 3 * 86_400_000).toISOString()
    useApoioStore.setState({ view: { open: true, ends_at } as never })
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} onOpenHub={() => {}} onAddServer={() => {}} />)
    const labels = (area: string) => within(screen.getByTestId(area)).getAllByRole('button').map((b) => b.props.accessibilityLabel as string)
    expect(labels('trilho-rolagem')).toEqual(['Mensagens diretas', 'BH RX', 'Stations', 'Adicionar um servidor'])
    expect(labels('trilho-rodape')).toEqual(['Melhorias', expect.stringMatching(/^Apoie a Salinha/)])
    await act(async () => useApoioStore.setState({ view: null }))
  })

  it('logo abaixo das DMs, quem te mandou mensagem não lida: foto e quantidade', async () => {
    const onOpenDm = jest.fn()
    useConversationsStore.setState({ conversations: [dm('c1', 'Ana', 3)] })
    const { toJSON } = await render(<ServerRail servers={servers} selectedId="s1" onSelect={() => {}} onOpenDm={onOpenDm} />)
    const labels = JSON.stringify(toJSON()).match(/"accessibilityLabel":"(Mensagens diretas|Ana|BH RX)[^"]*"/g)
    expect(labels?.map((l) => l.split('"')[3])).toEqual(['Mensagens diretas, 3 mensagens não lidas', 'Ana, 3 mensagens não lidas', 'BH RX'])
    await fireEvent.press(screen.getByRole('button', { name: 'Ana, 3 mensagens não lidas' }))
    expect(onOpenDm).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1', type: 'dm' }))
  })

  it('em chamada privada: contorno e selo de voz, mesmo sem não lida (#921)', async () => {
    const dms = [{ id: 'c1', title: 'Ana', type: 'dm' as const, avatarUrl: null, unread: 0, inCall: true }]
    await render(<RailDms dms={dms} onOpen={() => {}} />)
    expect(screen.getByRole('button', { name: 'Ana, em chamada' })).toBeOnTheScreen()
    expect(screen.getByTestId('rail-call-ring', { includeHiddenElements: true })).toHaveStyle({ borderColor: colors.green })
    expect(screen.getByTestId('rail-call-badge', { includeHiddenElements: true })).toHaveStyle({ backgroundColor: colors.greenStrong })
    expect(screen.queryByLabelText(/não lida/)).toBeNull()
  })

  it('em chamada e com não lidas: um item só, com os dois selos', async () => {
    const dms = [{ id: 'c1', title: 'Ana', type: 'dm' as const, avatarUrl: null, unread: 2, inCall: true }]
    await render(<RailDms dms={dms} onOpen={() => {}} />)
    expect(screen.getAllByRole('button', { name: /^Ana/ })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Ana, em chamada, 2 mensagens não lidas' })).toBeOnTheScreen()
    expect(screen.getByTestId('rail-call-badge', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('2 mensagens não lidas')).toBeOnTheScreen()
  })

  it('só não lida: sem contorno nem selo de voz', async () => {
    const dms = [{ id: 'c1', title: 'Ana', type: 'dm' as const, avatarUrl: null, unread: 1 }]
    await render(<RailDms dms={dms} onOpen={() => {}} />)
    expect(screen.queryByTestId('rail-call-ring', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('rail-call-badge', { includeHiddenElements: true })).toBeNull()
  })

  it('o "+" no fim abre criar ou entrar', async () => {
    const onAddServer = jest.fn()
    await render(<ServerRail servers={[]} selectedId={null} onSelect={() => {}} onAddServer={onAddServer} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar um servidor' }))
    expect(onAddServer).toHaveBeenCalled()
  })

  // Pedido do dono no teste do APK: os ícones em GIF ficavam parados no trilho.
  it('ícone em GIF anima no trilho (não pede o quadro parado)', async () => {
    await render(<ServerRail servers={[{ id: 's3', name: 'Bob', owner_id: 'u', icon_url: '/server-icons/a_bob.gif' }]} selectedId={null} onSelect={() => {}} />)
    expect(screen.getByLabelText('Foto de Bob').props.source.uri).toMatch(/a_bob\.gif$/)
  })
})
