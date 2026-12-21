import { describe, expect, it } from 'vitest'
import { topicFixture as topic } from './topicFixture'
import { topicMenuGroups, type TopicMenuInput } from './topicMenu'

const actions = (extra: Partial<TopicMenuInput> = {}): string[] =>
  topicMenuGroups({
    topic: topic({ joined: true }),
    forum: false,
    abilities: { edit: false, moderate: false },
    ...extra
  })
    .flat()
    .map((item) => item.action)

describe('topicMenuGroups', () => {
  it('quem só lê: seguir ou sair, notificações e participantes', () => {
    expect(actions()).toEqual(['leave', 'notifications', 'members'])
    expect(actions({ topic: topic({ joined: false }) })[0]).toBe('follow')
  })

  it('quem criou: também renomeia, muda a inatividade e fecha; não apaga', () => {
    expect(actions({ abilities: { edit: true, moderate: false } })).toEqual([
      'leave', 'notifications', 'members', 'rename', 'archive', 'close'
    ])
  })

  it('moderação: também apaga; fechado vira reabrir', () => {
    const list = actions({
      topic: topic({ archived: true, locked: true }),
      abilities: { edit: true, moderate: true }
    })
    expect(list).toContain('reopen')
    expect(list).not.toContain('close')
    expect(list.at(-1)).toBe('delete')
  })

  it('com mensagem de origem, dá para ir até ela', () => {
    expect(actions({ topic: topic({ source_message_id: 'm1' }) })).toContain('source')
  })

  it('post de fórum: etiquetas para quem edita, fixar para quem modera', () => {
    expect(actions({ forum: true, abilities: { edit: true, moderate: false } })).toContain('tags')
    const mod = actions({ forum: true, abilities: { edit: true, moderate: true } })
    expect(mod).toContain('pin')
    const pinned = topic({ pinned: true })
    expect(actions({ forum: true, topic: pinned, abilities: { edit: true, moderate: true } })).toContain('unpin')
  })

  it('num post os textos falam de post', () => {
    const labels = topicMenuGroups({
      topic: topic(), forum: true, abilities: { edit: true, moderate: true }
    }).flat().map((item) => item.label)
    expect(labels).toContain('Fechar post')
    expect(labels).toContain('Apagar post')
  })
})
