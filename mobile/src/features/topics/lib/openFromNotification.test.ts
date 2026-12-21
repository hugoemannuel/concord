import { openTopicFromNotification, roomOfRoute, type OpenTopicDeps } from './openFromNotification'

const DATA = { type: 'mention', channel_id: 't1', parent_id: 'c1', server_id: 's1', name: 'Raid' }
const TOPIC = { pathname: '/topico/[topicId]', params: { topicId: 't1', name: 'Raid', serverId: 's1', parentId: 'c1' } }

function setup(over: Partial<OpenTopicDeps> = {}, front?: string) {
  const push = jest.fn()
  const deps: OpenTopicDeps = { push, front: () => front, findChannel: async () => ({ id: 'c1', name: 'geral', type: 'text' }), ...over }
  return { push, open: (data: Record<string, unknown> = DATA) => openTopicFromNotification(data, deps) }
}

describe('openTopicFromNotification', () => {
  it('abre o canal e, por cima, o tópico: o voltar cai no canal', async () => {
    const { push, open } = setup()
    await open()
    expect(push.mock.calls).toEqual([[{ pathname: '/canal/[channelId]', params: { channelId: 'c1', name: 'geral', serverId: 's1' } }], [TOPIC]])
  })

  it('post: o voltar cai no fórum', async () => {
    const { push, open } = setup({ findChannel: async () => ({ id: 'c1', name: 'ideias', type: 'forum' }) })
    await open()
    expect(push.mock.calls[0][0].pathname).toBe('/forum/[channelId]')
  })

  it('já no canal pai: só o tópico; já no tópico: nada', async () => {
    const inParent = setup({}, 'c1')
    await inParent.open()
    expect(inParent.push.mock.calls).toEqual([[TOPIC]])
    const inTopic = setup({}, 't1')
    await inTopic.open()
    expect(inTopic.push).not.toHaveBeenCalled()
  })

  it('não achou o canal (sem rede): abre só o tópico', async () => {
    const { push, open } = setup({ findChannel: async () => undefined })
    await open()
    expect(push.mock.calls).toEqual([[TOPIC]])
  })

  it('dados sem o canal da mensagem não abrem nada', async () => {
    const { push, open } = setup()
    await open({ parent_id: 'c1' })
    expect(push).not.toHaveBeenCalled()
  })
})

describe('roomOfRoute', () => {
  it.each([
    ['topico/[topicId]', { topicId: 't1' }, 't1'],
    ['canal/[channelId]', { channelId: 'c1' }, 'c1'],
    ['forum/[channelId]/index', { channelId: 'f1' }, 'f1'],
    ['forum/[channelId]/novo', { channelId: 'f1' }, undefined],
    ['perfil/[id]', { id: 'u1' }, undefined],
    ['chamada', undefined, undefined]
  ])('%s', (name, params, room) => {
    expect(roomOfRoute({ name, params })).toBe(room)
  })

  it('sem rota ainda (app abrindo), nenhuma', () => {
    expect(roomOfRoute(undefined)).toBeUndefined()
  })
})
