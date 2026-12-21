import { describe, expect, it } from 'vitest'
import type { ConversationSummary } from '../../chat/api/conversations'
import type { Channel } from '../../servers/api/channels'
import type { Server } from '../../servers/api/servers'
import { topicFixture as topic } from '../../topics/lib/topicFixture'
import { filterSwitcherItems } from './quickSwitcher'
import { switcherItems, type SwitcherSources } from './quickSwitcherItems'

const user = (id: string): object => ({ id, username: id, display_name: id.toUpperCase() })
const sources = (extra: Partial<SwitcherSources> = {}): SwitcherSources => ({
  conversations: [],
  friends: [],
  servers: [{ id: 's1', name: 'Turma' } as Server],
  channelsByServer: {},
  topics: {},
  meId: 'eu',
  now: Date.parse('2026-12-21T12:00:00Z'),
  ...extra
})
const channel = (id: string, type?: string): Channel => ({ id, server_id: 's1', name: id, type }) as Channel

describe('switcherItems', () => {
  it('DM uma vez só, mesmo com a pessoa entre os amigos', () => {
    const dm = { id: 'd1', type: 'dm', other_user: user('ana'), members: [] } as unknown as ConversationSummary
    const items = switcherItems(sources({ conversations: [dm], friends: [user('ana'), user('bia')] as never }))
    expect(items.filter((i) => i.kind === 'person').map((i) => i.route)).toEqual(['/dm/ana', '/dm/bia'])
  })

  it('grupo diz quantos são', () => {
    const group = { id: 'g1', type: 'group', name: 'Rolê', members: [user('a'), user('b')] } as unknown as ConversationSummary
    expect(switcherItems(sources({ conversations: [group] }))[0].hint).toBe('2 membros')
  })

  it('canais de texto e fóruns; voz fica de fora', () => {
    const channelsByServer = { s1: [channel('geral'), channel('voz', 'voice'), channel('duvidas', 'forum')] }
    const channels = switcherItems(sources({ channelsByServer })).filter((i) => i.kind === 'channel')
    expect(channels.map((i) => i.label)).toEqual(['#geral', 'duvidas'])
  })

  it('tópicos ativos conhecidos, com a rota deles', () => {
    const topics = { t1: topic(), t2: topic({ id: 't2', archived: true }), t3: topic({ id: 't3', server_id: 'outro' }) }
    const found = switcherItems(sources({ topics })).filter((i) => i.kind === 'channel')
    expect(found).toEqual([
      {
        key: 'topic:t1',
        kind: 'channel',
        label: 'Churrasco',
        hint: 'Tópico em Turma',
        route: '/servers/s1/channels/c1/topicos/t1'
      }
    ])
  })
})

describe('com os apelidos que dei a amigos', () => {
  const people = {
    ana: { id: 'ana', username: 'ana01', display_name: 'Ana Souza', name_style: { font: 'serif' } },
    bia: { id: 'bia', username: 'bia02', display_name: 'Beatriz' }
  }
  const conversations = [
    { id: 'd1', type: 'dm', other_user: people.ana, members: [] },
    { id: 'g1', type: 'group', name: '', members: [{ id: 'eu', username: 'eu' }, people.bia] }
  ] as unknown as ConversationSummary[]
  const items = switcherItems(
    sources({ conversations, friends: [people.bia] as never, nicknames: { ana: 'Prima', bia: 'Bibi' } })
  )

  it('DM, grupo sem nome e amigo aparecem pelo apelido, sem o estilo do nome', () => {
    expect(items.slice(0, 3).map((i) => i.label)).toEqual(['Prima', 'Bibi', 'Bibi'])
    expect(items[0].nameStyle).toBeNull()
  })

  it('a busca acha pelo apelido, pelo nome de verdade e pelo @', () => {
    const found = (query: string): string[] => filterSwitcherItems(items, query).map((i) => i.route)
    for (const query of ['prima', 'souza', '@ana01']) expect(found(query)).toEqual(['/dm/ana'])
    expect(found('beatriz')).toEqual(['/dm/c/g1', '/dm/bia'])
  })
})
