import type { ForumSettings } from '../api/forum'
import { keepTags, needsTag, tagsOf } from './forumTags'

const tag = (id: string) => ({ id, name: id, emoji: '' })
const settings = (over: Partial<ForumSettings> = {}): ForumSettings => ({ channel_id: 'f1', guidelines: '', default_sort: 'activity', require_tag: true, tags: [tag('a'), tag('b')], ...over })

describe('etiquetas do post', () => {
  it('a etiqueta só é obrigatória se o fórum pede e tem alguma', () => {
    expect(needsTag(settings())).toBe(true)
    expect(needsTag(settings({ tags: [] }))).toBe(false)
    expect(needsTag(settings({ require_tag: false }))).toBe(false)
    expect(needsTag(null)).toBe(false)
  })

  it('mostra na ordem do fórum e deixa de fora a que foi apagada', () => {
    expect(tagsOf(settings().tags, ['b', 'a', 'apagada']).map((t) => t.id)).toEqual(['a', 'b'])
    expect(keepTags(settings(), ['apagada', 'b'])).toEqual(['b'])
  })
})
