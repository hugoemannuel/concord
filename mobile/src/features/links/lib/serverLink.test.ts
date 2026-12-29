import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { useServersStore } from '../../servers/store/serversStore'
import { openServerLink } from './serverLink'

jest.mock('../../servers/api/servers', () => ({ listServers: jest.fn() }))
jest.mock('../../servers/api/channels', () => ({ listChannels: jest.fn() }))

const channel = (id: string, type: string) => ({ id, name: id, type, server_id: 's1' })
const load = jest.fn()

beforeEach(() => {
  load.mockReset()
  useSelectedServerStore.setState({ serverId: null, chosen: false })
  useServersStore.setState({
    load,
    loadChannels: jest.fn().mockResolvedValue(undefined),
    status: 'ready',
    servers: [{ id: 's1', name: 'Toca' }] as never,
    channelsByServer: { s1: [channel('geral', 'text'), channel('ideias', 'forum'), channel('sala', 'voice')] as never }
  })
})

describe('link de um servidor', () => {
  it('servidor: abre a tela inicial nele', async () => {
    expect(await openServerLink({ serverId: 's1' })).toEqual({ home: true })
    expect(useSelectedServerStore.getState().serverId).toBe('s1')
  })

  it.each([
    ['geral', '/canal/[channelId]'],
    ['ideias', '/forum/[channelId]']
  ])('canal %s: abre a sala', async (channelId, pathname) => {
    expect(await openServerLink({ serverId: 's1', channelId })).toEqual({ route: { pathname, params: { channelId, name: channelId, serverId: 's1' } } })
  })

  it('tópico: abre o tópico', async () => {
    expect(await openServerLink({ serverId: 's1', channelId: 'geral', topicId: 't1' })).toMatchObject({ route: { pathname: '/topico/[topicId]', params: { topicId: 't1', parentId: 'geral' } } })
  })

  it('canal de voz: mostra o servidor, sem entrar na chamada', async () => {
    expect(await openServerLink({ serverId: 's1', channelId: 'sala' })).toEqual({ home: true })
  })

  it('canal que não vejo: mostra o servidor e diz por quê', async () => {
    expect(await openServerLink({ serverId: 's1', channelId: 'secreto' })).toEqual({ home: true, notice: 'Esse canal não existe ou você não tem acesso a ele.' })
  })

  it('servidor suspenso: mostra o aviso dele, sem procurar o canal nem o tópico', async () => {
    useServersStore.setState({ servers: [{ id: 's1', name: 'Toca', suspended_at: '2026-12-28T15:00:00Z' }] as never, channelsByServer: {} })
    expect(await openServerLink({ serverId: 's1', channelId: 'geral' })).toEqual({ home: true })
    expect(await openServerLink({ serverId: 's1', topicId: 't1' })).toEqual({ home: true })
    expect(useSelectedServerStore.getState().serverId).toBe('s1')
  })

  it('servidor de que não participo: avisa e não troca o que está aberto', async () => {
    expect(await openServerLink({ serverId: 'outro' })).toEqual({ notice: 'Você não faz parte deste servidor.' })
    expect(useSelectedServerStore.getState().serverId).toBeNull()
  })

  it('app acabando de abrir: espera a lista de servidores; sem internet, diz isso', async () => {
    useServersStore.setState({ status: 'idle', servers: [] })
    load.mockImplementationOnce(async () => useServersStore.setState({ status: 'ready', servers: [{ id: 's1' }] as never }))
    expect(await openServerLink({ serverId: 's1' })).toEqual({ home: true })
    useServersStore.setState({ status: 'idle', servers: [] })
    load.mockImplementationOnce(async () => useServersStore.setState({ status: 'error' }))
    expect(await openServerLink({ serverId: 's1' })).toEqual({ notice: 'Não foi possível abrir o link. Confira a internet e tente de novo.' })
  })
})
