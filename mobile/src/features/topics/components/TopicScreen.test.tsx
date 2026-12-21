import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { useAuthStore } from '../../auth/store/authStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { listServerRoles } from '../../servers/api/roles'
import { Perm } from '../../servers/lib/permissions'
import { useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { deleteTopic, editTopic, followTopic, getTopic } from '../api/topics'
import { topicFixture } from '../lib/topicFixture'
import { useTopicsStore } from '../store/topicsStore'
import { TopicScreen } from './TopicScreen'

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/topics', () => ({ getTopic: jest.fn(), editTopic: jest.fn(), followTopic: jest.fn(), leaveTopic: jest.fn(), deleteTopic: jest.fn() }))
jest.mock('../../servers/api/roles', () => ({ listServerRoles: jest.fn() }))
jest.mock('../../servers/api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../pins/api/pins', () => ({ listChannelPins: jest.fn().mockResolvedValue([]) }))
jest.mock('../../chat/hooks/useRoomMessages', () => ({
  useRoomMessages: () => ({ messages: [], status: 'ready', hasMore: false, loadMore: jest.fn(), send: jest.fn(), retry: jest.fn(), patchMessage: jest.fn(), dropMessage: jest.fn() })
}))

const MEMBER = Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES | Perm.ADD_REACTIONS
const roles = [
  { id: 'e', position: 0, permissions: MEMBER, is_default: true },
  { id: 'mod', position: 1, permissions: Perm.MANAGE_MESSAGES, is_default: false }
]
const parent = { id: 'c1', server_id: 's1', name: 'geral', type: 'text', created_by: 'x', created_at: '', updated_at: '', overwrites: [] }
const active = (over = {}) => topicFixture({ last_activity_at: new Date().toISOString(), ...over })

async function open(over = {}, myRoles: string[] = [], me = 'bia') {
  useAuthStore.setState({ user: { id: me, username: me } as never })
  useMyRolesStore.setState({ userId: me, byServer: { s1: myRoles } })
  useTopicsStore.getState().put(active(over))
  const onBack = jest.fn()
  await render(<TopicScreen topicId="t1" onBack={onBack} />)
  return { onBack }
}
const openOptions = () => fireEvent.press(screen.getByRole('button', { name: 'Mais opções do tópico' }))

beforeEach(() => {
  jest.clearAllMocks()
  useTopicsStore.getState().reset()
  useNotifySettingsStore.getState().reset()
  jest.mocked(listServerRoles).mockResolvedValue(roles as never)
  useServerRolesStore.setState({ byServer: { s1: roles } } as never)
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: [parent] } } as never)
})

describe('TopicScreen', () => {
  it('é o chat do canal com o nome do tópico e o canal de onde ele saiu', async () => {
    const { onBack } = await open()
    expect(screen.getByText('Raid de sábado')).toBeOnTheScreen()
    expect(screen.getByText('#geral')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem em Raid de sábado')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Tópicos' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('membro comum: segue o tópico e não vê renomear, fechar nem apagar', async () => {
    jest.mocked(followTopic).mockResolvedValue(active({ joined: true }))
    await open()
    await openOptions()
    expect(screen.queryByRole('button', { name: 'Renomear tópico' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Apagar tópico' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Seguir tópico' }))
    await waitFor(() => expect(useTopicsStore.getState().byId.t1.joined).toBe(true))
  })

  it('quem criou renomeia e fecha', async () => {
    jest.mocked(editTopic).mockResolvedValue(active({ archived: true }))
    await open({}, [], 'ana')
    await openOptions()
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar tópico' }))
    expect(editTopic).toHaveBeenCalledWith('t1', { closed: true })
    expect(await screen.findByText('Este tópico está arquivado. Uma mensagem nova o reabre.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem em Raid de sábado')).toBeOnTheScreen()
    await openOptions()
    await fireEvent.press(screen.getByRole('button', { name: 'Renomear tópico' }))
    expect(screen.getByLabelText('Nome do tópico').props.value).toBe('Raid de sábado')
  })

  it('fechado pela moderação: aviso no lugar do campo; quem modera continua escrevendo', async () => {
    await open({ locked: true, archived: true })
    expect(screen.getByText('Este tópico foi fechado pela moderação. Só ela pode escrever aqui.')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Mensagem em Raid de sábado')).toBeNull()
    await act(async () => useMyRolesStore.setState({ userId: 'bia', byServer: { s1: ['mod'] } }))
    expect(screen.getByLabelText('Mensagem em Raid de sábado')).toBeOnTheScreen()
  })

  it('quem modera apaga, com confirmação; a tela vira "não existe mais"', async () => {
    jest.mocked(deleteTopic).mockResolvedValue(undefined)
    await open({}, ['mod'])
    await openOptions()
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar tópico' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar' }))
    expect(await screen.findByText('Este tópico não existe mais')).toBeOnTheScreen()
    expect(deleteTopic).toHaveBeenCalledWith('t1')
  })

  it('tópico que não estava na lista é buscado; se não existe, avisa', async () => {
    jest.mocked(getTopic).mockRejectedValue(new ApiError(404, 'x', 'topic_not_found'))
    await render(<TopicScreen topicId="t9" name="Antigo" serverId="s1" onBack={jest.fn()} />)
    expect(getTopic).toHaveBeenCalledWith('t9')
    expect(await screen.findByText('Este tópico não existe mais')).toBeOnTheScreen()
  })

  it('as notificações são as do tópico', async () => {
    await open()
    await openOptions()
    await fireEvent.press(screen.getByRole('button', { name: 'Notificações' }))
    expect(useNotifySettingsStore.getState().modal).toEqual({ serverId: 's1', channelId: 't1', name: 'Raid de sábado', kind: 'topic' })
  })

  it('dado por apagado antes, mas com o acesso de volta: abre', async () => {
    useTopicsStore.getState().remove('t1')
    jest.mocked(getTopic).mockResolvedValue(active())
    await render(<TopicScreen topicId="t1" serverId="s1" onBack={jest.fn()} />)
    expect(await screen.findByLabelText('Mensagem em Raid de sábado')).toBeOnTheScreen()
  })
})
