import type { ForumSettings } from '../api/forum'
import { cleanTags, keepTags, needsTag, tagsOf } from './forumTags'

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

describe('cleanTags', () => {
  const draft = (name: string, id?: string) => ({ key: name || 'nova', id, name, emoji: '' })

  it('tira espaços e a linha nova vazia; quem já existe leva o id', () => {
    expect(cleanTags([draft(' Bug ', 'a'), draft('Ideia'), draft('  ')])).toEqual({ ok: true, tags: [{ id: 'a', name: 'Bug', emoji: '' }, { name: 'Ideia', emoji: '' }] })
  })

  it('recusa apagar o nome de uma que existe e dois nomes iguais', () => {
    expect(cleanTags([draft('', 'a')])).toEqual({ ok: false, error: 'Dê um nome à etiqueta ou use o botão de remover.' })
    expect(cleanTags([draft('Bug'), draft('bug ')])).toEqual({ ok: false, error: 'Há duas etiquetas com o nome "bug".' })
  })
})
