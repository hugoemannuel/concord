import { isArchivedNow, mergeTopics, sidebarTopics, SIDEBAR_TOPICS } from './topicList'
import { topicFixture as topic } from './topicFixture'

const NOW = Date.parse('2026-12-21T12:30:00Z')

describe('isArchivedNow', () => {
  it('fechado vale sempre; aberto arquiva sozinho quando passa do prazo', () => {
    expect(isArchivedNow(topic({ archived: true }), NOW)).toBe(true)
    expect(isArchivedNow(topic({ auto_archive_minutes: 60 }), NOW)).toBe(false)
    expect(isArchivedNow(topic({ auto_archive_minutes: 60 }), NOW + 31 * 60_000)).toBe(true)
  })
})

describe('post fixado', () => {
  it('não arquiva por tempo, só quando é fechado', () => {
    const old = { auto_archive_minutes: 60, last_activity_at: '2026-01-01T00:00:00Z', pinned: true } as const
    expect(isArchivedNow(topic(old), NOW)).toBe(false)
    expect(isArchivedNow(topic({ ...old, archived: true }), NOW)).toBe(true)
  })
})

describe('mergeTopics', () => {
  it('a cópia parada não vence a que teve atividade depois', () => {
    const live = topic({ message_count: 9, last_activity_at: '2026-12-21T12:10:00Z' })
    expect(mergeTopics([live], [topic()])[0].message_count).toBe(9)
  })

  it('o mais novo vence, sem repetir, por última atividade', () => {
    const old = topic({ id: 'a', name: 'velho', last_activity_at: '2026-12-21T10:00:00Z' })
    const fresh = topic({ id: 'a', name: 'novo', last_activity_at: '2026-12-21T12:10:00Z' })
    expect(mergeTopics([old, topic({ id: 'b' })], [fresh]).map((t) => [t.id, t.name])).toEqual([
      ['a', 'novo'],
      ['b', 'Raid de sábado']
    ])
  })
})

describe('sidebarTopics', () => {
  const all = { a: topic({ id: 'a' }), b: topic({ id: 'b', archived: true }), c: topic({ id: 'c', parent_id: 'outro' }) }

  it('só os ativos do canal', () => {
    expect(sidebarTopics(all, { id: 'c1', type: 'text' }, {}, NOW)).toEqual({ shown: [all.a], hidden: [] })
  })

  it('arquivado com mensagem não lida continua na lista', () => {
    expect(sidebarTopics(all, { id: 'c1', type: 'text' }, { b: 2 }, NOW).shown.map((t) => t.id)).toEqual(['b', 'a'])
  })

  it('canal de voz não tem tópico; no fórum, só os posts que eu sigo', () => {
    expect(sidebarTopics(all, { id: 'c1', type: 'voice' }, {}, NOW).shown).toEqual([])
    expect(sidebarTopics(all, { id: 'c1', type: 'forum' }, {}, NOW).shown).toEqual([])
    const mine = { a: topic({ id: 'a', joined: true }) }
    expect(sidebarTopics(mine, { id: 'c1', type: 'forum' }, {}, NOW).shown).toEqual([mine.a])
  })

  it('post que não sigo, mas em que me marcaram, aparece enquanto tem não lida', () => {
    expect(sidebarTopics(all, { id: 'c1', type: 'forum' }, { a: 1 }, NOW).shown).toEqual([all.a])
  })

  it('passou do limite: os que eu sigo primeiro e o resto fica escondido', () => {
    const many = Object.fromEntries(Array.from({ length: SIDEBAR_TOPICS + 2 }, (_, i) => [`t${i}`, topic({ id: `t${i}`, last_activity_at: `2026-12-21T12:0${i}:00Z`, joined: i === 0 })]))
    const { shown, hidden } = sidebarTopics(many, { id: 'c1', type: 'text' }, {}, NOW)
    expect(shown[0].id).toBe('t0')
    expect(shown).toHaveLength(SIDEBAR_TOPICS)
    expect(hidden.map((t) => t.id)).toEqual(['t2', 't1'])
  })
})
